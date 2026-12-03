import { z } from 'zod'

const cleanText = (value) => value.replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g, '').trim()
const text = (minimum, maximum, label) => z.string()
  .transform(cleanText)
  .pipe(z.string().min(minimum, `${label} is too short`).max(maximum, `${label} is too long`))
const email = z.string().trim().email('Enter a valid email address').max(254).transform(value => value.toLowerCase())

const taskFields = {
  title: text(3, 80, 'Title'),
  description: text(0, 300, 'Description'),
  priority: z.enum(['Low', 'Medium', 'High']),
  status: z.enum(['To do', 'In progress', 'Done']),
  dueDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Due date must use YYYY-MM-DD').refine(value => {
    const date = new Date(`${value}T00:00:00.000Z`)
    const today = new Date()
    today.setUTCHours(0, 0, 0, 0)
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value && date >= today
  }, 'Due date cannot be in the past or invalid'),
  assignee: email
}

export const createTaskSchema = z.object({
  ...taskFields,
  description: taskFields.description.default('')
}).strict()
export const updateTaskSchema = z.object({
  ...Object.fromEntries(Object.entries(taskFields).map(([key, schema]) => [key, schema.optional()]))
}).strict().refine(value => Object.keys(value).length > 0, 'At least one field is required')

const userFields = {
  name: text(2, 80, 'Name'),
  email,
  role: z.enum(['Admin', 'Member']),
  isActive: z.boolean()
}

const password = z.string()
  .min(8, 'Password must be at least 8 characters')
  .refine(value => Buffer.byteLength(value, 'utf8') <= 72, 'Password must be 72 bytes or fewer')

export const registerSchema = z.object({
  name: userFields.name,
  email,
  password
}).strict()
export const createUserSchema = z.object({
  ...userFields,
  password,
  role: userFields.role.default('Member'),
  isActive: userFields.isActive.default(true)
}).strict()
export const loginSchema = z.object({
  email,
  password: z.string().min(1, 'Password is required')
}).strict()
export const updateUserSchema = z.object({
  ...Object.fromEntries(Object.entries(userFields).map(([key, schema]) => [key, schema.optional()]))
}).strict().refine(value => Object.keys(value).length > 0, 'At least one field is required')
