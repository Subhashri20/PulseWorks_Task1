import { jest } from '@jest/globals'
import request from 'supertest'

process.env.JWT_SECRET = 'jest-test-secret-that-is-at-least-32-bytes'

const User = {
  create: jest.fn(),
  findOne: jest.fn(),
  findById: jest.fn(),
  find: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn()
}
const Task = {
  create: jest.fn(),
  find: jest.fn(),
  findById: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findByIdAndDelete: jest.fn()
}

jest.unstable_mockModule('../../pulseworks-backend/src/models/User.js', () => ({ default: User }))
jest.unstable_mockModule('../../pulseworks-backend/src/models/Task.js', () => ({ default: Task }))

const { default: app } = await import('../../pulseworks-backend/src/app.js')
const { AUTH_COOKIE_NAME, createAuthToken } = await import('../../pulseworks-backend/src/middleware/authMiddleware.js')
const { hashPassword } = await import('../../pulseworks-backend/src/utils/password.js')

const ADMIN_ID = '507f1f77bcf86cd799439011'
const MEMBER_ID = '507f1f77bcf86cd799439012'
const INACTIVE_ID = '507f1f77bcf86cd799439013'
const TASK_ID = '507f1f77bcf86cd799439014'
const PASSWORD = 'Correct-Horse-123'

function query(value) {
  const result = {
    select: jest.fn(() => result),
    sort: jest.fn(() => result),
    limit: jest.fn(() => result),
    then(resolve, reject) {
      return Promise.resolve(value).then(resolve, reject)
    },
    catch(reject) {
      return Promise.resolve(value).catch(reject)
    }
  }
  return result
}

function makeUser(overrides = {}) {
  const user = {
    id: MEMBER_ID,
    name: 'Test Member',
    email: 'member@example.com',
    role: 'Member',
    isActive: true,
    ...overrides
  }
  user.toJSON = () => {
    const { passwordHash: _passwordHash, toJSON: _toJSON, ...safeUser } = user
    return safeUser
  }
  return user
}

const admin = makeUser({
  id: ADMIN_ID,
  name: 'Test Admin',
  email: 'admin@example.com',
  role: 'Admin'
})
const member = makeUser()
const inactiveMember = makeUser({ id: INACTIVE_ID, isActive: false })
const users = new Map([
  [ADMIN_ID, admin],
  [MEMBER_ID, member],
  [INACTIVE_ID, inactiveMember]
])

function authCookie(userId) {
  return `${AUTH_COOKIE_NAME}=${createAuthToken(userId)}`
}

function futureDate() {
  return new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
}

const task = {
  id: TASK_ID,
  title: 'Prepare project plan',
  description: 'Draft the first version',
  priority: 'High',
  status: 'To do',
  dueDate: futureDate(),
  assignee: member.email
}

beforeEach(() => {
  jest.clearAllMocks()
  User.create.mockImplementation(async input => makeUser({
    id: INACTIVE_ID,
    name: input.name,
    email: input.email,
    role: input.role,
    isActive: input.isActive,
    passwordHash: input.passwordHash
  }))
  User.findOne.mockReturnValue(query(null))
  User.findById.mockImplementation(id => query(users.get(id) || null))
  User.find.mockReturnValue(query([admin, member]))
  User.findByIdAndUpdate.mockReturnValue(query(member))
  User.findByIdAndDelete.mockReturnValue(query(member))

  Task.create.mockImplementation(async input => ({ id: TASK_ID, ...input }))
  Task.find.mockReturnValue(query([task]))
  Task.findById.mockReturnValue(query(task))
  Task.findByIdAndUpdate.mockReturnValue(query({ ...task, status: 'In progress' }))
  Task.findByIdAndDelete.mockReturnValue(query(task))
})

describe('PulseWorks API', () => {
  test('returns API and health status', async () => {
    const api = await request(app).get('/api')
    const health = await request(app).get('/api/health')

    expect(api.statusCode).toBe(200)
    expect(api.body.message).toBe('API is working')
    expect(health.statusCode).toBe(200)
    expect(health.body.status).toBe('ok')
  })

  test('returns 404 for an invalid route', async () => {
    const response = await request(app).get('/invalid-route')

    expect(response.statusCode).toBe(404)
  })
})

describe('Auth routes', () => {
  test('registers a member with a password hash and auth cookie', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'New Member',
      email: 'new@example.com',
      password: PASSWORD
    })

    expect(response.statusCode).toBe(201)
    expect(response.body.data.passwordHash).toBeUndefined()
    expect(User.create.mock.calls[0][0]).toEqual(expect.objectContaining({
      email: 'new@example.com',
      role: 'Member',
      passwordHash: expect.any(String)
    }))
    expect(User.create.mock.calls[0][0].passwordHash).not.toBe(PASSWORD)
    expect(response.headers['set-cookie'][0]).toContain(`${AUTH_COOKIE_NAME}=`)
  })

  test('rejects invalid registration data', async () => {
    const response = await request(app).post('/api/auth/register').send({
      name: 'X',
      email: 'invalid',
      password: 'short'
    })

    expect(response.statusCode).toBe(400)
    expect(User.create).not.toHaveBeenCalled()
  })

  test('logs in with a correct password and rejects an incorrect one', async () => {
    User.findOne.mockReturnValue(query(makeUser({
      passwordHash: await hashPassword(PASSWORD)
    })))
    const success = await request(app).post('/api/auth/login').send({
      email: member.email,
      password: PASSWORD
    })
    const failure = await request(app).post('/api/auth/login').send({
      email: member.email,
      password: 'incorrect-password'
    })

    expect(success.statusCode).toBe(200)
    expect(success.body.data.passwordHash).toBeUndefined()
    expect(success.headers['set-cookie'][0]).toContain(`${AUTH_COOKIE_NAME}=`)
    expect(failure.statusCode).toBe(401)
  })

  test('returns the current user and rejects anonymous or inactive accounts', async () => {
    const current = await request(app).get('/api/auth/me').set('Cookie', authCookie(MEMBER_ID))
    const anonymous = await request(app).get('/api/auth/me')
    const inactive = await request(app).get('/api/auth/me').set('Cookie', authCookie(INACTIVE_ID))

    expect(current.statusCode).toBe(200)
    expect(current.body.data.email).toBe(member.email)
    expect(anonymous.statusCode).toBe(401)
    expect(inactive.statusCode).toBe(401)
  })

  test('logs out and clears the auth cookie', async () => {
    const response = await request(app).post('/api/auth/logout')

    expect(response.statusCode).toBe(204)
    expect(response.headers['set-cookie'][0]).toContain(`${AUTH_COOKIE_NAME}=`)
  })
})

describe('Task CRUD routes', () => {
  test('lists only the signed-in member tasks', async () => {
    const response = await request(app).get('/api/tasks').set('Cookie', authCookie(MEMBER_ID))

    expect(response.statusCode).toBe(200)
    expect(response.body.data).toHaveLength(1)
    expect(Task.find).toHaveBeenCalledWith({ assignee: member.email })
  })

  test('creates assigned tasks and rejects assigning tasks to others', async () => {
    const input = {
      title: 'Prepare project plan',
      description: 'Draft the first version',
      priority: 'High',
      status: 'To do',
      dueDate: futureDate(),
      assignee: member.email
    }
    const created = await request(app).post('/api/tasks').set('Cookie', authCookie(MEMBER_ID)).send(input)
    const forbidden = await request(app).post('/api/tasks')
      .set('Cookie', authCookie(MEMBER_ID))
      .send({ ...input, assignee: 'other@example.com' })

    expect(created.statusCode).toBe(201)
    expect(created.body.data.title).toBe(input.title)
    expect(forbidden.statusCode).toBe(403)
    expect(Task.create).toHaveBeenCalledTimes(1)
  })

  test('gets and updates an assigned task', async () => {
    const fetched = await request(app).get(`/api/tasks/${TASK_ID}`).set('Cookie', authCookie(MEMBER_ID))
    const updated = await request(app).patch(`/api/tasks/${TASK_ID}`)
      .set('Cookie', authCookie(MEMBER_ID))
      .send({ status: 'In progress' })

    expect(fetched.statusCode).toBe(200)
    expect(fetched.body.data.id).toBe(TASK_ID)
    expect(updated.statusCode).toBe(200)
    expect(updated.body.data.status).toBe('In progress')
    expect(Task.findByIdAndUpdate).toHaveBeenCalledWith(
      TASK_ID,
      { status: 'In progress' },
      expect.objectContaining({ new: true, runValidators: true })
    )
  })

  test('rejects access to another member task and malformed task ids', async () => {
    Task.findById.mockReturnValueOnce(query({ ...task, assignee: 'other@example.com' }))
    const forbidden = await request(app).get(`/api/tasks/${TASK_ID}`).set('Cookie', authCookie(MEMBER_ID))
    const invalidId = await request(app).get('/api/tasks/not-an-object-id').set('Cookie', authCookie(ADMIN_ID))

    expect(forbidden.statusCode).toBe(403)
    expect(invalidId.statusCode).toBe(400)
  })

  test('allows admins to delete tasks and rejects member deletes', async () => {
    const memberResponse = await request(app).delete(`/api/tasks/${TASK_ID}`).set('Cookie', authCookie(MEMBER_ID))
    const adminResponse = await request(app).delete(`/api/tasks/${TASK_ID}`).set('Cookie', authCookie(ADMIN_ID))

    expect(memberResponse.statusCode).toBe(403)
    expect(adminResponse.statusCode).toBe(204)
    expect(Task.findByIdAndDelete).toHaveBeenCalledTimes(1)
  })
})

describe('User CRUD routes', () => {
  test('allows admins to list and create users', async () => {
    const listed = await request(app).get('/api/users').set('Cookie', authCookie(ADMIN_ID))
    const created = await request(app).post('/api/users')
      .set('Cookie', authCookie(ADMIN_ID))
      .send({ name: 'Created User', email: 'created@example.com', password: PASSWORD })

    expect(listed.statusCode).toBe(200)
    expect(listed.body.data).toHaveLength(2)
    expect(created.statusCode).toBe(201)
    expect(created.body.data.passwordHash).toBeUndefined()
    expect(User.create.mock.calls[0][0].passwordHash).not.toBe(PASSWORD)
  })

  test('allows admins to get, update, and delete users', async () => {
    User.findByIdAndUpdate.mockReturnValue(query(makeUser({ name: 'Updated Member' })))
    const fetched = await request(app).get(`/api/users/${MEMBER_ID}`).set('Cookie', authCookie(ADMIN_ID))
    const updated = await request(app).patch(`/api/users/${MEMBER_ID}`)
      .set('Cookie', authCookie(ADMIN_ID))
      .send({ name: 'Updated Member' })
    const deleted = await request(app).delete(`/api/users/${MEMBER_ID}`).set('Cookie', authCookie(ADMIN_ID))

    expect(fetched.statusCode).toBe(200)
    expect(fetched.body.data.email).toBe(member.email)
    expect(updated.statusCode).toBe(200)
    expect(updated.body.data.name).toBe('Updated Member')
    expect(deleted.statusCode).toBe(204)
  })

  test('blocks member and anonymous user management requests', async () => {
    const memberResponse = await request(app).get('/api/users').set('Cookie', authCookie(MEMBER_ID))
    const anonymousResponse = await request(app).get('/api/users')

    expect(memberResponse.statusCode).toBe(403)
    expect(anonymousResponse.statusCode).toBe(401)
  })
})
