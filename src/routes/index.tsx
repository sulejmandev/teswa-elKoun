import { createFileRoute } from '@tanstack/react-router'
import { Story } from '../story/Story'

export const Route = createFileRoute('/')({ component: Story })
