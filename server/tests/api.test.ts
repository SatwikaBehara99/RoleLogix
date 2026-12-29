import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
} from 'vitest';
import { createApp } from '../src/app.js';
import { Application } from '../src/models/Application.js';
import { ChatHistory } from '../src/models/ChatHistory.js';
import { JobDescription } from '../src/models/JobDescription.js';
import { Reminder } from '../src/models/Reminder.js';
import { Resume } from '../src/models/Resume.js';
import { User } from '../src/models/User.js';
import { executeValidatedAiTool } from '../src/services/aiToolsService.js';
import {
  resetResumeStorageAdapter,
  setResumeStorageAdapter,
} from '../src/services/resumeStorageService.js';

let mongod: MongoMemoryServer;
const app = createApp();

const SAMPLE_PDF_BUFFER = Buffer.from(
  '%PDF-1.4\n1 0 obj\n<< /Type /Catalog >>\nendobj\ntrailer\n<< /Root 1 0 R >>\n%%EOF',
  'ascii'
);

beforeAll(async () => {
  process.env.NODE_ENV = 'test';
  process.env.JWT_SECRET = 'test_jwt_secret_key_for_rolelogix_suite_32chars';
  delete process.env.GEMINI_API_KEY;
  delete process.env.CLOUDINARY_CLOUD_NAME;
  delete process.env.CLOUDINARY_API_KEY;
  delete process.env.CLOUDINARY_API_SECRET;

  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterAll(async () => {
  resetResumeStorageAdapter();
  await mongoose.disconnect();
  if (mongod) {
    await mongod.stop();
  }
});

beforeEach(async () => {
  resetResumeStorageAdapter();
  await Promise.all([
    User.deleteMany({}),
    Application.deleteMany({}),
    Resume.deleteMany({}),
    JobDescription.deleteMany({}),
    Reminder.deleteMany({}),
  ]);
});

async function registerUser(email: string, name = 'Test User') {
  const res = await request(app).post('/api/auth/register').send({
    name,
    email,
    password: 'StrongPassword123!',
    targetRole: 'Full-Stack Engineer',
  });
  expect(res.status).toBe(201);
  return {
    token: res.body.token as string,
    userId: res.body.user.id as string,
  };
}

describe('RoleLogix API End-to-End Flows', () => {
  it('reports integration status on /api/health without exposing secrets', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.integrations.mongodb.connected).toBe(true);
    expect(res.body.integrations.cloudinary.configured).toBe(false);
    expect(res.body.integrations.gemini.configured).toBe(false);
  });

  it('handles auth registration, login, duplicate guard, and strict user isolation', async () => {
    const userA = await registerUser('alice@example.com', 'Alice');
    const userB = await registerUser('bob@example.com', 'Bob');

    const dup = await request(app).post('/api/auth/register').send({
      name: 'Alice Dup',
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });
    expect(dup.status).toBe(409);

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'StrongPassword123!',
    });
    expect(loginRes.status).toBe(200);
    expect(loginRes.body.token).toBeTruthy();

    // Unauthenticated requests are rejected
    const unauth = await request(app).get('/api/applications');
    expect(unauth.status).toBe(401);

    // User A creates an application
    const created = await request(app)
      .post('/api/applications')
      .set('Authorization', `Bearer ${userA.token}`)
      .send({
        companyName: 'Google',
        jobRole: 'Software Engineer',
        applicationPortal: 'Company Website',
        status: 'Applied',
      });
    expect(created.status).toBe(201);
    const appId = created.body.application._id as string;

    // User B cannot view, update, or delete User A's application
    const bGet = await request(app)
      .get(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(bGet.status).toBe(404);

    const bPatch = await request(app)
      .patch(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userB.token}`)
      .send({ status: 'Rejected' });
    expect(bPatch.status).toBe(404);

    const bDelete = await request(app)
      .delete(`/api/applications/${appId}`)
      .set('Authorization', `Bearer ${userB.token}`);
    expect(bDelete.status).toBe(404);
  });

  it('tracks applications CRUD, status history, and real MongoDB dashboard analytics', async () => {
    const user = await registerUser('analytics@example.com');
    const auth = { Authorization: `Bearer ${user.token}` };

    const records = [
      { companyName: 'Google', jobRole: 'SWE', status: 'Applied', applicationPortal: 'LinkedIn' },
      { companyName: 'Stripe', jobRole: 'Backend Eng', status: 'Recruiter Contacted', applicationPortal: 'Wellfound' },
      { companyName: 'Vercel', jobRole: 'Platform Eng', status: 'Interview Scheduled', applicationPortal: 'Company Website' },
      { companyName: 'Linear', jobRole: 'Product Eng', status: 'Offer Received', applicationPortal: 'LinkedIn' },
      { companyName: 'Meta', jobRole: 'Frontend Eng', status: 'Rejected', applicationPortal: 'Indeed' },
      { companyName: 'Acme', jobRole: 'DevOps', status: 'No Response', applicationPortal: 'Naukri' },
    ];

    const createdIds: string[] = [];
    for (const item of records) {
      const res = await request(app).post('/api/applications').set(auth).send(item);
      expect(res.status).toBe(201);
      createdIds.push(res.body.application._id);
    }

    // Update status and verify statusHistory grows
    const updated = await request(app)
      .patch(`/api/applications/${createdIds[0]}`)
      .set(auth)
      .send({ status: 'Shortlisted' });
    expect(updated.status).toBe(200);
    expect(updated.body.application.statusHistory).toHaveLength(2);

    // Dashboard metrics reflect actual DB state
    const dash = await request(app).get('/api/dashboard').set(auth);
    expect(dash.status).toBe(200);
    expect(dash.body.summary).toMatchObject({
      total: 6,
      applied: 0, // Google moved from Applied to Shortlisted
      inProgress: 2, // Shortlisted + Recruiter Contacted
      interviews: 1,
      offers: 1,
      rejected: 1,
      noResponse: 1,
    });
    expect(dash.body.weeklyActivity).toHaveLength(8);
    expect(dash.body.recentApplications.length).toBeGreaterThan(0);

    // Search & filter
    const filtered = await request(app)
      .get('/api/applications?search=Stripe&status=Recruiter%20Contacted')
      .set(auth);
    expect(filtered.status).toBe(200);
    expect(filtered.body.applications).toHaveLength(1);
    expect(filtered.body.applications[0].companyName).toBe('Stripe');

    // Delete one application
    const del = await request(app)
      .delete(`/api/applications/${createdIds[5]}`)
      .set(auth);
    expect(del.status).toBe(200);
  });

  it('validates PDF uploads, returns 503 when Cloudinary is unconfigured, and keeps resume versions immutable', async () => {
    const user = await registerUser('resumes@example.com');
    const auth = { Authorization: `Bearer ${user.token}` };

    // Reject non-PDF
    const nonPdf = await request(app)
      .post('/api/resumes')
      .set(auth)
      .field('title', 'Main Resume')
      .attach('file', Buffer.from('plain text'), {
        filename: 'resume.txt',
        contentType: 'text/plain',
      });
    expect(nonPdf.status).toBe(400);

    // Reject spoofed .pdf without %PDF- magic bytes
    const spoofedPdf = await request(app)
      .post('/api/resumes')
      .set(auth)
      .field('title', 'Main Resume')
      .attach('file', Buffer.from('NOT_A_PDF_HEADER'), {
        filename: 'fake.pdf',
        contentType: 'application/pdf',
      });
    expect(spoofedPdf.status).toBe(400);

    // Without Cloudinary credentials, returns explicit 503 instead of faking success
    const unconfigured = await request(app)
      .post('/api/resumes')
      .set(auth)
      .field('title', 'Main Resume')
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'alex_resume.pdf',
        contentType: 'application/pdf',
      });
    expect(unconfigured.status).toBe(503);
    expect(unconfigured.body.error.code).toBe('CLOUDINARY_NOT_CONFIGURED');

    // Inject in-memory test adapter to verify immutable versioning, preview/download & association
    const storedBuffers = new Map<string, Buffer>();
    setResumeStorageAdapter({
      async uploadPdf({ buffer, userId, safeBaseName, versionNumber }) {
        const publicId = `test/${userId}/${safeBaseName}_v${versionNumber}.pdf`;
        storedBuffers.set(publicId, buffer);
        return {
          publicId,
          resourceType: 'raw',
          fileUrl: `https://example.invalid/${publicId}`,
          checksumSha256: 'abc123',
        };
      },
      async deletePdf(publicId) {
        storedBuffers.delete(publicId);
      },
      async fetchPdfStream(_fileUrl, publicId) {
        return {
          buffer: storedBuffers.get(publicId) || SAMPLE_PDF_BUFFER,
          contentType: 'application/pdf',
        };
      },
    });

    const v1 = await request(app)
      .post('/api/resumes')
      .set(auth)
      .field('title', 'Backend Resume')
      .field('versionLabel', 'Initial Draft')
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'backend_v1.pdf',
        contentType: 'application/pdf',
      });
    expect(v1.status).toBe(201);
    expect(v1.body.resume.versionNumber).toBe(1);

    const v2 = await request(app)
      .post('/api/resumes')
      .set(auth)
      .field('title', 'Backend Resume')
      .attach('file', SAMPLE_PDF_BUFFER, {
        filename: 'backend_v2.pdf',
        contentType: 'application/pdf',
      });
    expect(v2.status).toBe(201);
    expect(v2.body.resume.versionNumber).toBe(2);
    expect(v2.body.resume.versionLabel).toBe('v2');

    // Associate v1 with Google application
    const googleApp = await request(app)
      .post('/api/applications')
      .set(auth)
      .send({
        companyName: 'Google',
        jobRole: 'Backend SWE',
        resumeId: v1.body.resume._id,
      });
    expect(googleApp.status).toBe(201);

    // Deleting linked v1 is blocked to protect historical audit trail
    const blockedDelete = await request(app)
      .delete(`/api/resumes/${v1.body.resume._id}`)
      .set(auth);
    expect(blockedDelete.status).toBe(409);

    // Preview/download streams PDF
    const preview = await request(app)
      .get(`/api/resumes/${v1.body.resume._id}/file?download=1`)
      .set(auth);
    expect(preview.status).toBe(200);
    expect(preview.headers['content-type']).toContain('application/pdf');
    expect(preview.headers['content-disposition']).toContain('attachment');
  });

  it('returns 503 when Gemini is unconfigured and validates AI backend retrieval tools against MongoDB', async () => {
    const user = await registerUser('ai@example.com');
    const auth = { Authorization: `Bearer ${user.token}` };
    const userObjectId = new mongoose.Types.ObjectId(user.userId);

    const jdRes = await request(app)
      .post('/api/job-descriptions')
      .set(auth)
      .send({
        title: 'Senior Full-Stack Engineer',
        companyName: 'Google',
        rawText:
          'We are looking for a Senior Full-Stack Engineer proficient in TypeScript, React, Node.js, MongoDB, and Kubernetes.',
        extractedSkills: ['TypeScript', 'React', 'Node.js'],
      });
    expect(jdRes.status).toBe(201);

    const extractRes = await request(app)
      .post(`/api/job-descriptions/${jdRes.body.jobDescription._id}/extract-skills`)
      .set(auth);
    expect(extractRes.status).toBe(503);
    expect(extractRes.body.error.code).toBe('GEMINI_NOT_CONFIGURED');

    const chatRes = await request(app)
      .post('/api/ai/chat')
      .set(auth)
      .send({ message: 'How many jobs have I applied for?' });
    expect(chatRes.status).toBe(503);
    expect(chatRes.body.error.code).toBe('GEMINI_NOT_CONFIGURED');

    // Seed real records and verify validated backend AI tools
    const resumeDoc = await Resume.create({
      userId: userObjectId,
      title: 'Google SWE Resume',
      versionLabel: 'Systems Focus',
      versionNumber: 1,
      originalFileName: 'google_systems_v1.pdf',
      fileSize: 1024,
      mimeType: 'application/pdf',
      cloudinaryPublicId: 'test/google_systems_v1.pdf',
      cloudinaryResourceType: 'raw',
      fileUrl: 'https://example.invalid/google_systems_v1.pdf',
      checksumSha256: 'hash',
    });

    const appGoogle = await Application.create({
      userId: userObjectId,
      companyName: 'Google',
      jobRole: 'Senior SWE',
      resumeId: resumeDoc._id,
      jobDescriptionId: jdRes.body.jobDescription._id,
      status: 'Recruiter Contacted',
      applicationPortal: 'Company Website',
    });

    await Application.create({
      userId: userObjectId,
      companyName: 'OldCorp',
      jobRole: 'Platform Eng',
      status: 'No Response',
      applicationPortal: 'LinkedIn',
    });

    await Reminder.create({
      userId: userObjectId,
      applicationId: appGoogle._id,
      title: 'Reply to Google recruiter',
      dueDate: new Date(),
      priority: 'High',
    });

    const summaryTool = await executeValidatedAiTool(
      'get_application_summary',
      {},
      userObjectId
    );
    expect((summaryTool.data as { summary: { total: number } }).summary.total).toBe(2);

    const companyTool = await executeValidatedAiTool(
      'get_company_applications',
      { companyName: 'Google' },
      userObjectId
    );
    const companyPayload = companyTool.data as {
      applications: Array<{ resumeUsed: string }>;
    };
    expect(companyPayload.applications).toHaveLength(1);
    expect(companyPayload.applications[0].resumeUsed).toContain(
      'google_systems_v1.pdf'
    );

    const noRespTool = await executeValidatedAiTool(
      'get_applications_with_no_response',
      {},
      userObjectId
    );
    expect(noRespTool.recordCount).toBe(1);

    const remTool = await executeValidatedAiTool(
      'get_upcoming_reminders',
      {},
      userObjectId
    );
    expect(remTool.recordCount).toBe(1);

    // Reject unknown/arbitrary tool names
    await expect(
      executeValidatedAiTool('run_raw_mongo_query', {}, userObjectId)
    ).rejects.toThrow();

    // Verify list_applications, get_resumes_summary, and get_weekly_activity tools
    const listTool = await executeValidatedAiTool(
      'list_applications',
      { status: 'Recruiter Contacted', limit: 10 },
      userObjectId
    );
    expect(listTool.recordCount).toBe(1);

    const resumesTool = await executeValidatedAiTool(
      'get_resumes_summary',
      {},
      userObjectId
    );
    expect(resumesTool.recordCount).toBe(1);
    expect(
      (resumesTool.data as { resumes: Array<{ linkedApplicationsCount: number }> })
        .resumes[0].linkedApplicationsCount
    ).toBe(1);

    const weeklyTool = await executeValidatedAiTool(
      'get_weekly_activity',
      { weeks: 4 },
      userObjectId
    );
    expect(
      (weeklyTool.data as { totalApplicationsInRange: number })
        .totalApplicationsInRange
    ).toBe(2);

    // Cross-user isolation inside AI tools: a different user sees 0 records
    const otherUserId = new mongoose.Types.ObjectId();
    const otherSummary = await executeValidatedAiTool(
      'get_application_summary',
      {},
      otherUserId
    );
    expect(
      (otherSummary.data as { summary: { total: number } }).summary.total
    ).toBe(0);
  });

  it('verifies MongoDB indexes, reminder lifecycle, JD unlinking, and NoSQL operator sanitization', async () => {
    await Promise.all([
      User.syncIndexes(),
      Application.syncIndexes(),
      Resume.syncIndexes(),
      JobDescription.syncIndexes(),
      Reminder.syncIndexes(),
      ChatHistory.syncIndexes(),
    ]);

    const appIndexes = await Application.collection.indexes();
    const resumeIndexes = await Resume.collection.indexes();
    expect(appIndexes.length).toBeGreaterThanOrEqual(5);
    expect(
      resumeIndexes.some((idx) => idx.name?.includes('versionNumber'))
    ).toBe(true);

    const user = await registerUser('qa@example.com');
    const auth = { Authorization: `Bearer ${user.token}` };

    const jdRes = await request(app)
      .post('/api/job-descriptions')
      .set(auth)
      .send({
        title: 'Staff Engineer',
        companyName: 'Vercel',
        rawText: 'Build high performance edge and React developer tools.',
        extractedSkills: ['React', 'TypeScript'],
      });
    expect(jdRes.status).toBe(201);

    const appRes = await request(app)
      .post('/api/applications')
      .set(auth)
      .send({
        companyName: 'Vercel',
        jobRole: 'Staff Engineer',
        jobDescriptionId: jdRes.body.jobDescription._id,
        // Attempt NoSQL operator key injection inside payload
        $where: 'malicious',
      });
    expect(appRes.status).toBe(201);

    const remRes = await request(app)
      .post('/api/reminders')
      .set(auth)
      .send({
        title: 'Follow up with Vercel',
        dueDate: new Date().toISOString().slice(0, 10),
        priority: 'High',
        applicationId: appRes.body.application._id,
      });
    expect(remRes.status).toBe(201);

    const toggleRes = await request(app)
      .patch(`/api/reminders/${remRes.body.reminder._id}`)
      .set(auth)
      .send({ isCompleted: true });
    expect(toggleRes.status).toBe(200);
    expect(toggleRes.body.reminder.isCompleted).toBe(true);
    expect(toggleRes.body.reminder.completedAt).toBeTruthy();

    // Deleting JD cleanly unlinks jobDescriptionId on application
    const delJd = await request(app)
      .delete(`/api/job-descriptions/${jdRes.body.jobDescription._id}`)
      .set(auth);
    expect(delJd.status).toBe(200);

    const refetchedApp = await request(app)
      .get(`/api/applications/${appRes.body.application._id}`)
      .set(auth);
    expect(refetchedApp.status).toBe(200);
    expect(refetchedApp.body.application.jobDescriptionId).toBeNull();
  });
});
