import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { addDays, toDay } from '@/calendar/dates'
import {
  account,
  blocksData,
  goalsData,
  relationsData,
  settingsData,
  suggestionsData,
  templatesData,
  testSettings,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'
import { dueLabel } from './goal'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/goals', async () => (await import('../test/mockData')).goalsData)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/suggestions', async () => (await import('../test/mockData')).suggestionsData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const today = toDay(new Date())
const goal = (id: string, title: string, changes: object = {}) => ({
  id,
  title,
  description: '',
  target_date: null,
  status: 'active',
  parent_id: null,
  user_id: 'u',
  created_at: '',
  updated_at: '',
  ...changes,
})
const step = (id: string, goal_id: string, title: string, position: number, done = false) => ({
  id,
  goal_id,
  title,
  position,
  done,
  user_id: 'u',
  created_at: '',
  updated_at: '',
})

const tech = goal('t', 'Learn tech', { target_date: addDays(today, 3), description: 'Get better' })
const python = goal('p', 'Learn Python', { parent_id: 't', target_date: addDays(today, -2) })
const servicenow = goal('s', 'Learn ServiceNow', { parent_id: 't', status: 'done' })
const garden = goal('g', 'Plant a garden', { status: 'archived' })

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))

describe('due dates', () => {
  it('say how far off they are', () => {
    expect(dueLabel('2026-12-09', '2026-12-09')).toBe('Due today')
    expect(dueLabel('2026-12-10', '2026-12-09')).toBe('Due tomorrow')
    expect(dueLabel('2026-12-12', '2026-12-09')).toBe('Due in 3 days')
    expect(dueLabel('2026-12-08', '2026-12-09')).toBe('1 day overdue')
    expect(dueLabel('2026-12-01', '2026-12-09')).toBe('8 days overdue')
  })
})

describe('Goals & Projects', () => {
  const { goals, checklist } = goalsData

  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    goals.list.mockResolvedValue([tech, python, servicenow, garden])
    checklist.list.mockResolvedValue([
      step('a', 't', 'Pick a course', 0, true),
      step('b', 't', 'Finish week 1', 1),
      step('c', 't', 'Build something', 2),
    ])
    goals.create.mockResolvedValue(goal('n', 'New'))
    goals.update.mockResolvedValue(undefined)
    goals.remove.mockResolvedValue(undefined)
    checklist.add.mockResolvedValue(undefined)
    checklist.update.mockResolvedValue(undefined)
    checklist.remove.mockResolvedValue(undefined)
    for (const list of [
      'tags',
      'categories',
      'priorities',
      'frequencies',
      'ratingScales',
    ] as const) {
      templatesData[list].list.mockResolvedValue([])
    }
    templatesData.categories.list.mockResolvedValue([
      { id: 'health', name: 'Health', color: 'green' },
    ])
    templatesData.types.list.mockResolvedValue([
      { id: 'tasks', name: 'Tasks', description: '', is_default: true },
      { id: 'habits', name: 'Habits', description: '', is_default: true },
    ])
    suggestionsData.listTitles.mockResolvedValue([])
    suggestionsData.listHidden.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
    blocksData.listForGoals.mockResolvedValue([])
    blocksData.listProgress.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    blocksData.linkGoal.mockResolvedValue(undefined)
    blocksData.unlinkGoal.mockResolvedValue(undefined)
    blocksData.create.mockResolvedValue(undefined)
  })

  async function openList() {
    renderApp('/goals')
    return within(await screen.findByRole('list', { name: 'Goals & Projects' }))
  }

  it('is in the menu, after Habits', async () => {
    renderApp('/goals')
    const menu = within(await screen.findByRole('navigation', { name: 'Sidebar' }))
    const names = menu.getAllByRole('link').map((link) => link.textContent)
    expect(names.indexOf('Goals & Projects')).toBe(names.indexOf('Habits') + 1)
  })

  it('lists active items with their sub-items, target dates and checklists', async () => {
    const list = await openList()

    expect(list.getByRole('link', { name: 'Learn tech' })).toHaveAttribute('href', '/goals/t')
    expect(list.getByText('Due in 3 days')).toBeInTheDocument()
    expect(list.getByText('Checklist 1 of 3')).toBeInTheDocument()
    const inside = within(list.getByRole('list', { name: 'Inside Learn tech' }))
    expect(inside.getByText('2 days overdue')).toHaveClass('text-destructive')
    expect(inside.getByText('(done)')).toBeInTheDocument()
    expect(list.queryByText('Plant a garden')).not.toBeInTheDocument()
  })

  it('shows done and archived items on their own', async () => {
    await openList()

    click('Archived (1)')

    expect(await screen.findByRole('link', { name: 'Plant a garden' })).toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Learn tech' })).not.toBeInTheDocument()
  })

  it('adds an item, inside another if chosen', async () => {
    await openList()

    click('New item')
    const dialog = within(await screen.findByRole('dialog'))
    fireEvent.click(dialog.getByRole('button', { name: 'Add item' }))
    expect(await dialog.findByRole('alert')).toHaveTextContent('Enter a name')

    fireEvent.change(dialog.getByLabelText('Name'), { target: { value: 'Learn Go' } })
    fireEvent.change(dialog.getByLabelText('Target date (optional)'), {
      target: { value: '2027-03-01' },
    })
    // Only items on their own can hold others
    expect(dialog.queryByRole('option', { name: 'Learn Python' })).not.toBeInTheDocument()
    fireEvent.change(dialog.getByLabelText('Inside'), { target: { value: 't' } })
    fireEvent.click(dialog.getByRole('button', { name: 'Add item' }))

    await vi.waitFor(() =>
      expect(goals.create).toHaveBeenCalledWith({
        title: 'Learn Go',
        description: '',
        target_date: '2027-03-01',
        parent_id: 't',
      }),
    )
  })

  describe('an item', () => {
    async function openItem(id = 't') {
      renderApp(`/goals/${id}`)
      // Loaded once its own buttons show
      await screen.findByRole('button', { name: 'Edit' })
    }

    it('shows its details and the items inside it', async () => {
      await openItem()

      expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Learn tech')
      expect(screen.getByText('Get better')).toBeInTheDocument()
      const inside = within(screen.getByRole('list', { name: 'Inside Learn tech' }))
      expect(inside.getAllByRole('link').map((link) => link.textContent)).toEqual([
        'Learn Python',
        'Learn ServiceNow',
      ])
    })

    it('can’t be moved inside another while it holds items', async () => {
      await openItem()

      click('Edit')

      expect(await screen.findByLabelText('Inside')).toBeDisabled()
    })

    it('has no items of its own when inside another', async () => {
      await openItem('p')

      expect(screen.getByRole('link', { name: 'Learn tech' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'New sub-item' })).not.toBeInTheDocument()
    })

    it('ticks, adds, renames and reorders checklist steps', async () => {
      await openItem()
      const steps = within(screen.getByRole('list', { name: 'Checklist' }))

      fireEvent.click(steps.getByLabelText('Done: Finish week 1'))
      await vi.waitFor(() => expect(checklist.update).toHaveBeenCalledWith('b', { done: true }))

      const name = steps.getByLabelText('Step: Build something')
      fireEvent.change(name, { target: { value: 'Build a CLI' } })
      fireEvent.blur(name)
      await vi.waitFor(() =>
        expect(checklist.update).toHaveBeenCalledWith('c', { title: 'Build a CLI' }),
      )

      fireEvent.click(steps.getByRole('button', { name: 'Move “Build something” up' }))
      await vi.waitFor(() => {
        expect(checklist.update).toHaveBeenCalledWith('c', { position: 1 })
        expect(checklist.update).toHaveBeenCalledWith('b', { position: 2 })
      })

      fireEvent.change(screen.getByLabelText('New step'), { target: { value: 'Share it' } })
      click('Add')
      await vi.waitFor(() => expect(checklist.add).toHaveBeenCalledWith('t', 'Share it', 3))
    })

    describe('with linked blocks', () => {
      const linked = (id: string, title: string, goalIds: string[], changes: object = {}) => ({
        id,
        title,
        type_id: 'tasks',
        habit_direction: null,
        auto_completes: false,
        start_date: addDays(today, -3),
        end_date: null,
        start_time: null,
        end_time: null,
        status: null,
        pane_position: null,
        recurrence_kind: 'none',
        recurrence_rule: null,
        repeat_until: null,
        completion_kind: 'simple',
        goal_amount: null,
        goal_unit: null,
        times_per_period: null,
        period: null,
        frequency_id: null,
        tag_ids: [],
        category_ids: [],
        goal_ids: goalIds,
        occurrences: [],
        ...changes,
      })
      const course = linked('b1', 'Watch lecture 1', ['t'], { status: 'completed' })
      const exercise = linked('b2', 'Python exercises', ['p'])
      const practice = linked('b3', 'Practice', ['t'], {
        type_id: 'habits',
        habit_direction: 'positive',
        start_date: addDays(today, -1),
        recurrence_kind: 'schedule',
        recurrence_rule: 'FREQ=DAILY',
        occurrences: [
          {
            occurs_on: addDays(today, -1),
            occurs_at: '00:00:00',
            added: false,
            removed: false,
            status: 'completed',
            moved_to: null,
          },
        ],
      })

      beforeEach(() => {
        blocksData.listForGoals.mockResolvedValue([course, exercise, practice])
        checklist.list.mockResolvedValue([
          step('a', 't', 'Pick a course', 0, true),
          step('x', 'p', 'Install Python', 0),
        ])
      })

      it('counts its steps with those of the items inside it', async () => {
        await openItem()

        // Checklists of both, and the one-time blocks of both. Habits aren't steps
        expect(await screen.findByText('2 of 4 steps done')).toBeInTheDocument()
        expect(blocksData.listForGoals).toHaveBeenCalledWith(['t', 'p', 's'])
        const habits = within(await screen.findByRole('table'))
        expect(habits.getByRole('rowheader', { name: 'Practice' })).toBeInTheDocument()
      })

      it('lists only its own linked blocks, and unlinks one', async () => {
        await openItem()
        const list = within(
          await screen.findByRole('list', { name: 'Blocks linked to Learn tech' }),
        )

        expect(list.getAllByRole('button', { name: /^Unlink/ })).toHaveLength(2)
        expect(list.queryByText('Python exercises')).not.toBeInTheDocument()
        fireEvent.click(list.getByRole('button', { name: 'Unlink “Practice”' }))

        await vi.waitFor(() => expect(blocksData.unlinkGoal).toHaveBeenCalledWith('b3', 't'))
      })

      it('links an existing block found by name', async () => {
        blocksData.directory.mockResolvedValue([
          { id: 'b1', title: 'Watch lecture 1', replaced_by: null },
          { id: 'b9', title: 'Read a Python book', replaced_by: null },
          { id: 'b8', title: 'Read old', replaced_by: 'b9' },
          { id: 'b7', title: 'Gardening', replaced_by: null },
        ])
        await openItem()

        click('Link existing')
        const dialog = within(await screen.findByRole('dialog'))
        fireEvent.change(dialog.getByLabelText('Find a block'), { target: { value: 'read' } })
        // Already linked ones and older versions of a habit aren't offered
        const offered = within(await dialog.findByRole('list', { name: 'Blocks to link' }))
        expect(offered.getAllByRole('listitem').map((item) => item.textContent)).toEqual([
          'Read a Python bookLink',
        ])
        fireEvent.click(offered.getByRole('button', { name: 'Link “Read a Python book”' }))

        await vi.waitFor(() => expect(blocksData.linkGoal).toHaveBeenCalledWith('b9', 't'))
      })

      it('adds a new block already linked to it', async () => {
        goals.titles.mockResolvedValue([{ id: 't', title: 'Learn tech', status: 'active' }])
        await openItem()

        click('Add a block')
        const form = within(await screen.findByRole('region', { name: 'Add a block' }))
        fireEvent.change(form.getByLabelText('Title'), { target: { value: 'Read docs' } })
        expect(await form.findByRole('button', { name: 'Unlink Learn tech' })).toBeInTheDocument()
        fireEvent.click(form.getByRole('button', { name: 'Add block' }))

        await vi.waitFor(() =>
          expect(blocksData.create).toHaveBeenCalledWith(
            expect.objectContaining({ title: 'Read docs', goalIds: ['t'] }),
          ),
        )
      })
    })

    it('is marked done, archived and deleted', async () => {
      await openItem()

      click('Mark done')
      await vi.waitFor(() => expect(goals.update).toHaveBeenCalledWith('t', { status: 'done' }))
      click('Archive')
      await vi.waitFor(() => expect(goals.update).toHaveBeenCalledWith('t', { status: 'archived' }))

      click('Delete')
      expect(screen.getByText(/The items inside it stay, on their own/)).toBeInTheDocument()
      click('Confirm delete')
      await vi.waitFor(() => expect(goals.remove).toHaveBeenCalledWith('t'))
      expect(await screen.findByRole('list', { name: 'Goals & Projects' })).toBeInTheDocument()
    })
  })
})
