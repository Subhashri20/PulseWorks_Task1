import request from 'supertest'
import app from '../../pulseworks-backend/src/app.js'

describe('PulseWorks API Testing', () => {

  test('Should return API working message', async () => {
    const res = await request(app).get('/api')

    expect(res.statusCode).toBe(200)
    expect(res.body.message).toBe('API is working')
  })

  test('Should return health status', async () => {
    const res = await request(app).get('/api/health')

    expect(res.statusCode).toBe(200)
    expect(res.body.status).toBe('ok')
  })

  test('Should return 404 for invalid route', async () => {
    const res = await request(app).get('/invalid-route')

    expect(res.statusCode).toBe(404)
  })

})