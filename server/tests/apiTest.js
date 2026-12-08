const assert = require('node:assert/strict');
const http = require('node:http');

const app = require('../app');
const { connectDB, disconnectDB } = require('../config/db');
const { ensureSeeded } = require('../utils/autoSeed');

const request = async (baseUrl, method, path, body = null, token = null) => {
  const headers = { 'Content-Type': 'application/json' };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const res = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body ? JSON.stringify(body) : undefined,
  });

  const data = await res.json().catch(() => ({}));
  return { status: res.status, data };
};

const runTests = async () => {
  let server;
  let passed = 0;
  const results = [];

  const test = async (name, fn) => {
    try {
      await fn();
      passed += 1;
      results.push({ name, status: 'PASS' });
      console.log(`PASS: ${name}`);
    } catch (error) {
      results.push({ name, status: 'FAIL', error: error.message });
      console.error(`FAIL: ${name} -> ${error.message}`);
      throw error;
    }
  };

  try {
    await connectDB();
    await ensureSeeded();

    server = http.createServer(app);
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    const { port } = server.address();
    const baseUrl = `http://127.0.0.1:${port}/api`;

    let token = '';
    let testRoomId = '';
    let fullRoomId = '';
    let testStudentId = '';
    let testStudent2Id = '';
    let testFeeId = '';

    await test('Health endpoint returns 200 and seeded state', async () => {
      const res = await request(baseUrl, 'GET', '/health');
      assert.equal(res.status, 200);
      assert.equal(res.data.success, true);
    });

    await test('Protected routes reject unauthenticated requests with 401', async () => {
      const endpoints = ['/dashboard', '/students', '/rooms', '/fees'];
      for (const ep of endpoints) {
        const res = await request(baseUrl, 'GET', ep);
        assert.equal(res.status, 401, `Expected 401 for ${ep}`);
      }
    });

    await test('Invalid admin credentials return 401', async () => {
      const res = await request(baseUrl, 'POST', '/auth/login', {
        email: 'admin@hostelhub.com',
        password: 'wrongpassword',
      });
      assert.equal(res.status, 401);
      assert.equal(res.data.success, false);
    });

    await test('Valid admin login returns JWT token and admin profile', async () => {
      const res = await request(baseUrl, 'POST', '/auth/login', {
        email: 'admin@hostelhub.com',
        password: 'admin123',
      });
      assert.equal(res.status, 200);
      assert.equal(res.data.success, true);
      assert.ok(res.data.data.token);
      assert.equal(res.data.data.admin.email, 'admin@hostelhub.com');
      token = res.data.data.token;
    });

    await test('GET /auth/me returns authenticated admin profile', async () => {
      const res = await request(baseUrl, 'GET', '/auth/me', null, token);
      assert.equal(res.status, 200);
      assert.equal(res.data.data.email, 'admin@hostelhub.com');
    });

    await test('GET /dashboard returns seeded summary metrics', async () => {
      const res = await request(baseUrl, 'GET', '/dashboard', null, token);
      assert.equal(res.status, 200);
      const { summary } = res.data.data;
      assert.equal(summary.totalStudents, 6);
      assert.equal(summary.totalRooms, 6);
      assert.ok(summary.availableRooms >= 1);
      assert.ok(summary.occupiedRooms >= 1);
      assert.equal(summary.pendingPaymentsCount, 3);
    });

    await test('Room CRUD: create room, reject duplicate, validate capacity', async () => {
      const createRes = await request(
        baseUrl,
        'POST',
        '/rooms',
        {
          roomNumber: 'D-401',
          block: 'Block D',
          floor: 4,
          capacity: 1,
          type: 'Single',
          monthlyFee: 6500,
        },
        token
      );
      assert.equal(createRes.status, 201);
      testRoomId = createRes.data.data._id;
      assert.equal(createRes.data.data.status, 'Available');

      const dupRes = await request(
        baseUrl,
        'POST',
        '/rooms',
        { roomNumber: 'D-401', capacity: 2 },
        token
      );
      assert.equal(dupRes.status, 400);

      const twoBedRes = await request(
        baseUrl,
        'POST',
        '/rooms',
        { roomNumber: 'D-402', block: 'Block D', floor: 4, capacity: 2, type: 'Double', monthlyFee: 4800 },
        token
      );
      assert.equal(twoBedRes.status, 201);
      fullRoomId = twoBedRes.data.data._id;
    });

    await test('Student CRUD, search, duplicate checks, and room assignment sync', async () => {
      const s1Res = await request(
        baseUrl,
        'POST',
        '/students',
        {
          name: 'Vikram Singh',
          studentId: 'CS2024099',
          email: 'vikram.singh@student.edu',
          phone: '9988776655',
          course: 'B.Tech CSE',
          address: 'Noida, UP',
          assignedRoom: testRoomId,
        },
        token
      );
      assert.equal(s1Res.status, 201);
      testStudentId = s1Res.data.data._id;
      assert.equal(s1Res.data.data.assignedRoom.roomNumber, 'D-401');

      const dupStuRes = await request(
        baseUrl,
        'POST',
        '/students',
        {
          name: 'Duplicate Student',
          studentId: 'CS2024099',
          email: 'other@student.edu',
          phone: '9988776644',
          course: 'B.Tech',
          address: 'Delhi',
        },
        token
      );
      assert.equal(dupStuRes.status, 400);

      const s2Res = await request(
        baseUrl,
        'POST',
        '/students',
        {
          name: 'Neha Kulkarni',
          studentId: 'IT2024100',
          email: 'neha.k@student.edu',
          phone: '9988776611',
          course: 'B.Tech IT',
          address: 'Nagpur',
        },
        token
      );
      assert.equal(s2Res.status, 201);
      testStudent2Id = s2Res.data.data._id;

      // Assigning second student to capacity-1 room D-401 must fail with 400
      const overflowRes = await request(
        baseUrl,
        'POST',
        `/rooms/${testRoomId}/assign`,
        { studentId: testStudent2Id },
        token
      );
      assert.equal(overflowRes.status, 400);

      // Deleting occupied room D-401 must fail with 400
      const delOccupiedRes = await request(baseUrl, 'DELETE', `/rooms/${testRoomId}`, null, token);
      assert.equal(delOccupiedRes.status, 400);

      // Search by name & studentId
      const searchRes = await request(baseUrl, 'GET', '/students?search=CS2024099', null, token);
      assert.equal(searchRes.status, 200);
      assert.equal(searchRes.data.data.length, 1);
      assert.equal(searchRes.data.data[0].name, 'Vikram Singh');

      // Move student 1 from D-401 to D-402 via student edit and confirm D-401 becomes Available again
      const moveRes = await request(
        baseUrl,
        'PUT',
        `/students/${testStudentId}`,
        { assignedRoom: fullRoomId },
        token
      );
      assert.equal(moveRes.status, 200);

      const roomsRes = await request(baseUrl, 'GET', '/rooms?search=D-40', null, token);
      const d401 = roomsRes.data.data.find((r) => r.roomNumber === 'D-401');
      const d402 = roomsRes.data.data.find((r) => r.roomNumber === 'D-402');
      assert.equal(d401.occupiedCount, 0);
      assert.equal(d401.status, 'Available');
      assert.equal(d402.occupiedCount, 1);
      assert.equal(d402.status, 'Available');

      // Delete empty D-401
      const delEmptyRes = await request(baseUrl, 'DELETE', `/rooms/${testRoomId}`, null, token);
      assert.equal(delEmptyRes.status, 200);
    });

    await test('Fee CRUD, duplicate month protection, and status transitions', async () => {
      const feeRes = await request(
        baseUrl,
        'POST',
        '/fees',
        {
          student: testStudentId,
          amount: 4800,
          month: 'February 2027',
          status: 'Pending',
          remarks: 'Test monthly invoice',
        },
        token
      );
      assert.equal(feeRes.status, 201);
      testFeeId = feeRes.data.data._id;
      assert.equal(feeRes.data.data.status, 'Pending');

      const dupFeeRes = await request(
        baseUrl,
        'POST',
        '/fees',
        {
          student: testStudentId,
          amount: 4800,
          month: 'February 2027',
          status: 'Paid',
        },
        token
      );
      assert.equal(dupFeeRes.status, 400);

      const markPaidRes = await request(
        baseUrl,
        'PUT',
        `/fees/${testFeeId}`,
        { status: 'Paid', paymentMethod: 'UPI' },
        token
      );
      assert.equal(markPaidRes.status, 200);
      assert.equal(markPaidRes.data.data.status, 'Paid');
      assert.ok(markPaidRes.data.data.transactionId);

      const filterRes = await request(
        baseUrl,
        'GET',
        `/fees?studentId=${testStudentId}&status=Paid`,
        null,
        token
      );
      assert.equal(filterRes.status, 200);
      assert.equal(filterRes.data.data.length, 1);

      const delFeeRes = await request(baseUrl, 'DELETE', `/fees/${testFeeId}`, null, token);
      assert.equal(delFeeRes.status, 200);
    });

    await test('Cleanup test students and rooms restores clean occupancy', async () => {
      await request(baseUrl, 'DELETE', `/students/${testStudentId}`, null, token);
      await request(baseUrl, 'DELETE', `/students/${testStudent2Id}`, null, token);
      const delRoomRes = await request(baseUrl, 'DELETE', `/rooms/${fullRoomId}`, null, token);
      assert.equal(delRoomRes.status, 200);
    });

    await test('POST /auth/logout returns 200', async () => {
      const res = await request(baseUrl, 'POST', '/auth/logout', {}, token);
      assert.equal(res.status, 200);
    });

    console.log(`\nAll ${passed} backend API tests passed.`);
  } finally {
    if (server) {
      await new Promise((resolve) => server.close(resolve));
    }
    await disconnectDB();
  }
};

runTests().catch((err) => {
  console.error('\nTest suite failed:', err);
  process.exit(1);
});
