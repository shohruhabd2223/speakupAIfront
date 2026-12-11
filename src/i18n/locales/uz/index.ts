import type en from '../en'
import type { Widen } from '../types'
import core from './core'
import auth from './auth'
import onboarding from './onboarding'
import home from './home'
import practice from './practice'
import exams from './exams'
import more from './more'

const messages: Widen<typeof en> = { ...core, ...auth, ...onboarding, ...home, ...practice, ...exams, ...more }
export default messages
