import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { toDay } from '@/calendar/dates'
import {
  account,
  blocksData,
  goalsData,
  relationsData,
  settingsData,
  suggestionsData,
  templatesData,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/suggestions', async () => (await import('../test/mockData')).suggestionsData)
vi.mock('@/data/goals', async () => (await import('../test/mockData')).goalsData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const type = (id: string, name: string, is_default = true) => ({
  id,
  name,
  description: '',
  is_default,
  ...stamps,
})
const priority = (id: string, name: string, position: number, is_none = false) => ({
  id,
  name,
  position,
  is_none,
  ...stamps,
})
const label = (id: string, name: string, color: string) => ({ id, name, color, ...stamps })

const block = {
  id: 'b1',
  title: 'Dentist',
  type_id: 'appointments',
  description: 'Bring the forms',
  priority_id: 'high',
  habit_direction: null,
  start_date: '2026-12-05',
  end_date: '2026-12-05',
  start_time: '09:00:00',
  end_time: '09:30:00',
  time_zone: 'Asia/Manila',
  status: null,
  pane_position: null,
  tag_ids: ['planning'],
  category_ids: ['health'],
  recurrence_kind: 'none',
  recurrence_rule: null,
  times_per_period: null,
  period: null,
  frequency_id: null,
  repeat_until: null,
  completion_kind: 'simple',
  goal_amount: null,
  goal_unit: null,
  ...stamps,
}
const unscheduled = {
  ...block,
  id: 'b2',
  title: 'Buy milk',
  type_id: 'tasks',
  description: '',
  priority_id: 'none',
  start_date: null,
  end_date: null,
  start_time: null,
  end_time: null,
  time_zone: null,
  tag_ids: [],
  category_ids: ['health'],
}

async function open() {
  renderApp('/blocks')
  await screen.findByRole('navigation', { name: 'Sidebar' })
}

function type_(
  label: string,
  value: string,
  scope: Pick<typeof screen, 'getByLabelText'> = screen,
) {
  fireEvent.change(scope.getByLabelText(label), { target: { value } })
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

async function openForm() {
  await screen.findByText('Dentist')
  await vi.waitFor(() => expect(screen.getByRole('button', { name: 'New block' })).toBeEnabled())
  click('New block')
  return within(screen.getByRole('region', { name: 'Add a block' }))
}

/** Opens a form's list of categories, which shows apart from the form */
async function openCategories(form: ReturnType<typeof within>) {
  fireEvent.click(form.getByRole('button', { name: /^Categories/ }))
  return within(await screen.findByRole('dialog', { name: 'Choose categories' }))
}

describe('Blocks', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    blocksData.listFloating.mockResolvedValue([])
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    templatesData.types.list.mockResolvedValue([
      type('tasks', 'Tasks'),
      type('habits', 'Habits'),
      { ...type('appointments', 'Appointments'), auto_completes: true },
    ])
    templatesData.priorities.list.mockResolvedValue([
      priority('high', 'High', 1),
      priority('none', 'None', 2, true),
    ])
    templatesData.tags.list.mockResolvedValue([label('planning', 'planning', 'blue')])
    templatesData.categories.list.mockResolvedValue([label('health', 'Health', 'green')])
    templatesData.frequencies.list.mockResolvedValue([
      { id: 'occasionally', name: 'Occasionally', ...stamps },
      { id: 'regularly', name: 'Regularly', ...stamps },
    ])
    blocksData.listSubBlocks.mockResolvedValue([])
    blocksData.directory.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
    blocksData.list.mockResolvedValue([block, unscheduled])
    settingsData.getSettings.mockResolvedValue({
      defaultDurationMinutes: 30,
      defaultCategoryId: 'health',
    })
    suggestionsData.listTitles.mockResolvedValue([])
    suggestionsData.listHidden.mockResolvedValue([])
  })

  it('lists the latest blocks with their details', async () => {
    await open()

    const item = within((await screen.findByText('Dentist')).closest('li')!)
    expect(item.getByText(/Appointments/)).toHaveTextContent(/High priority/)
    expect(item.getByText(/9:00/)).toBeInTheDocument()
    expect(item.getByText('Health')).toBeInTheDocument()
    expect(item.getByText('planning')).toBeInTheDocument()
    expect(item.getByText('Bring the forms')).toBeInTheDocument()
    expect(
      within(screen.getByText('Buy milk').closest('li')!).getByText(/Unscheduled/),
    ).toBeInTheDocument()
    expect(blocksData.list).toHaveBeenCalledWith('latest', undefined, {}, 'active', 'newest')
  })

  it('sorts the list, loading it in that order', async () => {
    blocksData.list.mockResolvedValue([
      { ...block, id: 'a', title: 'apples' },
      { ...block, id: 'z', title: 'Zebra' },
      { ...block, id: 'm', title: 'mango' },
    ])
    await open()
    await screen.findByText('Zebra')

    fireEvent.change(screen.getByLabelText('Sort'), { target: { value: 'title' } })

    await vi.waitFor(() =>
      expect(blocksData.list).toHaveBeenLastCalledWith('latest', undefined, {}, 'active', 'title'),
    )
    await screen.findByText('Zebra')
    // The order they appear on the page
    const text = document.body.textContent ?? ''
    const names = ['Zebra', 'mango', 'apples'].sort((a, b) => text.indexOf(a) - text.indexOf(b))
    expect(names).toEqual(['apples', 'mango', 'Zebra'])
    // How often is only for repeating blocks
    expect(screen.queryByRole('option', { name: 'How often' })).toBeNull()
  })

  it('keeps the list on screen, faded, while another view of it loads', async () => {
    blocksData.list.mockResolvedValue([{ ...block, id: 'a', title: 'apples' }])
    await open()
    await screen.findByText('apples')
    let finish: (blocks: unknown) => void = () => {}
    blocksData.list.mockReturnValue(new Promise((resolve) => (finish = resolve)))

    click('Archived')
    expect(screen.queryByText('Loading…')).toBeNull()
    await vi.waitFor(() => expect(screen.getByText('apples').closest('[aria-busy]')).not.toBeNull())

    finish([{ ...block, id: 'o', title: 'old plans' }])
    expect(await screen.findByText('old plans')).toBeInTheDocument()
    expect(screen.getByText('old plans').closest('[aria-busy]')).toBeNull()
  })

  it('lists archived blocks', async () => {
    blocksData.list.mockResolvedValue([])
    await open()

    click('Archived')
    await vi.waitFor(() =>
      expect(blocksData.list).toHaveBeenCalledWith('archived', undefined, {}, 'active', 'newest'),
    )
  })

  it('finds completed and cancelled blocks, and shows the status', async () => {
    blocksData.list.mockResolvedValue([{ ...block, status: 'cancelled' }])
    await open()

    expect(await screen.findByText(/Appointments · Cancelled/)).toBeInTheDocument()

    click('Cancelled')
    await vi.waitFor(() =>
      expect(blocksData.list).toHaveBeenCalledWith('cancelled', undefined, {}, 'active', 'newest'),
    )
    click('Completed')
    await vi.waitFor(() =>
      expect(blocksData.list).toHaveBeenCalledWith('completed', undefined, {}, 'active', 'newest'),
    )
  })

  it('filters to blocks without a date', async () => {
    await open()
    await screen.findByText('Dentist')

    click('Unscheduled')

    await vi.waitFor(() =>
      expect(blocksData.list).toHaveBeenCalledWith(
        'unscheduled',
        undefined,
        {},
        'active',
        'newest',
      ),
    )
  })

  describe('filters', () => {
    it('lists repeating blocks, active ones first', async () => {
      await open()
      await screen.findByText('Dentist')

      click('Repeating')
      await vi.waitFor(() =>
        expect(blocksData.list).toHaveBeenCalledWith(
          'repeating',
          undefined,
          {},
          'active',
          'newest',
        ),
      )
      click('Ended')
      await vi.waitFor(() =>
        expect(blocksData.list).toHaveBeenCalledWith('repeating', undefined, {}, 'ended', 'newest'),
      )
    })

    it('narrows the list by a category from the address, and lets the filter go', async () => {
      renderApp('/blocks?category=health')
      await screen.findByText('Dentist')

      await vi.waitFor(() =>
        expect(blocksData.list).toHaveBeenCalledWith(
          'latest',
          undefined,
          { categoryId: 'health' },
          'active',
          'newest',
        ),
      )
      click('Remove filter Category: Health')
      await vi.waitFor(() =>
        expect(blocksData.list).toHaveBeenLastCalledWith(
          'latest',
          undefined,
          {},
          'active',
          'newest',
        ),
      )
    })

    it('takes blocks without a priority as the None priority', async () => {
      await open()
      await screen.findByText('Dentist')

      fireEvent.click(screen.getByRole('button', { name: 'Filter' }))
      type_('Priority', 'none')
      type_('Tag', 'planning')

      await vi.waitFor(() =>
        expect(blocksData.list).toHaveBeenLastCalledWith(
          'latest',
          undefined,
          { tagId: 'planning', priority: { id: 'none', none: true } },
          'active',
          'newest',
        ),
      )
      expect(screen.getByRole('list', { name: 'Filters' })).toHaveTextContent(
        /Tag: planning.*Priority: None/,
      )
    })
  })

  it('adds a block with only a title and a type', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()

    type_('Title', '  Water plants ', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith({
        title: 'Water plants',
        typeId: 'tasks',
        habitDirection: null,
        priorityId: 'none',
        startDate: null,
        endDate: null,
        startTime: null,
        endTime: null,
        description: '',
        askRating: false,
        ratingScaleId: null,
        icon: null,
        tagIds: [],
        categoryIds: ['health'],
        goalIds: [],
        recurrence: { kind: 'none' },
        repeatUntil: null,
        completion: { kind: 'simple' },
        reminder: { off: false, before: null, at: null },
      }),
    )
    // Closes the form and reloads the list
    await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Add a block' })).toBeNull())
    expect(blocksData.list).toHaveBeenCalledTimes(2)
  })

  it('adds a block with an icon', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()

    type_('Title', 'Gym', form)
    fireEvent.click(form.getByRole('button', { name: 'Icon None' }))
    const picker = within(await screen.findByRole('dialog', { name: 'Choose icon' }))
    fireEvent.click(picker.getByRole('button', { name: 'Dumbbell' }))
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(expect.objectContaining({ icon: 'dumbbell' })),
    )
  })

  it('shows a block’s icon beside its title', async () => {
    blocksData.list.mockResolvedValue([{ ...unscheduled, icon: 'dumbbell' }])
    await open()

    const title = await screen.findByText(unscheduled.title)
    expect(title.querySelector('svg.lucide-dumbbell')).not.toBeNull()
  })

  describe('reminders', () => {
    it('reminds a timed block at the default, a preset, or a custom time', async () => {
      blocksData.create.mockResolvedValue(undefined)
      await open()
      const form = await openForm()

      type_('Title', 'Dentist', form)
      // Only a block with a date can remind
      expect(form.queryByLabelText('Reminder')).toBeNull()
      type_('Start date', '2026-12-20', form)
      type_('Start time', '09:00', form)
      expect(form.getByLabelText('Reminder')).toHaveDisplayValue('Default (10 min before)')
      type_('Reminder', 'custom', form)
      type_('How long before', '2', form)
      type_('Unit', 'days', form)
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({ reminder: { off: false, before: 2880, at: null } }),
        ),
      )
    })

    it('reminds at most two weeks before', async () => {
      await open()
      const form = await openForm()

      type_('Title', 'Dentist', form)
      type_('Start date', '2026-12-20', form)
      type_('Start time', '09:00', form)
      type_('Reminder', 'custom', form)
      type_('How long before', '15', form)
      type_('Unit', 'days', form)
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      expect(await form.findByText('A reminder can come at most 2 weeks before')).toBeVisible()
      expect(blocksData.create).not.toHaveBeenCalled()
    })

    it('turns a timed block’s reminder off', async () => {
      blocksData.create.mockResolvedValue(undefined)
      await open()
      const form = await openForm()

      type_('Title', 'Dentist', form)
      type_('Start date', '2026-12-20', form)
      type_('Start time', '09:00', form)
      fireEvent.click(form.getByRole('button', { name: 'Remove reminder' }))
      expect(form.queryByLabelText('Reminder')).toBeNull()
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({ reminder: { off: true, before: null, at: null } }),
        ),
      )
    })

    it('reminds a block without a time at a time of day', async () => {
      blocksData.create.mockResolvedValue(undefined)
      await open()
      const form = await openForm()

      type_('Title', 'Pay rent', form)
      type_('Start date', '2026-12-20', form)
      expect(form.queryByLabelText('Reminder')).toBeNull()
      fireEvent.click(form.getByRole('button', { name: 'Add reminder' }))
      type_('Reminder time', '08:30', form)
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({ reminder: { off: false, before: null, at: '08:30' } }),
        ),
      )
    })
  })

  it('needs at least one category', async () => {
    await open()
    const form = await openForm()

    type_('Title', 'Water plants', form)
    fireEvent.click((await openCategories(form)).getByRole('checkbox', { name: 'Health' }))
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    expect(await form.findByText('Choose at least one category')).toBeInTheDocument()
    expect(blocksData.create).not.toHaveBeenCalled()
  })

  it('adds a scheduled block with a priority, tag and category', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()

    type_('Title', 'Run', form)
    type_('Priority', 'high', form)
    type_('Start date', '2026-12-06', form)
    type_('Start time', '06:30', form)
    type_('End date', '2026-12-06', form)
    type_('End time', '07:15', form)
    // A new block starts in the default category
    expect((await openCategories(form)).getByRole('checkbox', { name: 'Health' })).toBeChecked()
    fireEvent.change(form.getByRole('combobox', { name: 'Tags' }), { target: { value: 'plan' } })
    fireEvent.mouseDown(form.getByRole('option', { name: 'planning' }))
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({
          priorityId: 'high',
          startDate: '2026-12-06',
          startTime: '06:30',
          endDate: '2026-12-06',
          endTime: '07:15',
          tagIds: ['planning'],
          categoryIds: ['health'],
        }),
      ),
    )
  })

  it('offers to make a tag no one has yet, and makes it on save', async () => {
    blocksData.create.mockResolvedValue(undefined)
    templatesData.tags.add.mockResolvedValue('errands')
    await open()
    const form = await openForm()

    type_('Title', 'Groceries', form)
    const tags = form.getByRole('combobox', { name: 'Tags' })
    fireEvent.change(tags, { target: { value: 'plan' } })
    // Only what matches is suggested
    expect(
      within(form.getByRole('listbox', { name: 'Tag suggestions' }))
        .getAllByRole('option')
        .map((option) => option.textContent),
    ).toEqual(['planning', 'Create tag “plan”'])
    // A tag that already exists isn't made again
    fireEvent.change(tags, { target: { value: 'Planning' } })
    expect(form.queryByRole('option', { name: /Create tag/ })).toBeNull()
    fireEvent.change(tags, { target: { value: 'Errands' } })
    fireEvent.keyDown(tags, { key: 'Enter' })
    expect(form.getByText('(new)')).toBeInTheDocument()
    expect(templatesData.tags.add).not.toHaveBeenCalled()
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({ tagIds: ['errands'] }),
      ),
    )
    expect(templatesData.tags.add).toHaveBeenCalledWith('Errands')
  })

  it('loads Goals & Projects only to link one', async () => {
    blocksData.create.mockResolvedValue(undefined)
    goalsData.goals.list.mockResolvedValue([
      { id: 'g1', title: 'Learn Spanish', status: 'active' },
      { id: 'g2', title: 'Old plan', status: 'done' },
    ])
    goalsData.goals.titles.mockResolvedValue([
      { id: 'g1', title: 'Learn Spanish', status: 'active' },
    ])
    await open()
    const form = await openForm()
    type_('Title', 'Practice', form)
    expect(goalsData.goals.list).not.toHaveBeenCalled()

    fireEvent.click(form.getByRole('button', { name: 'Link to a goal or project' }))
    const search = form.getByRole('combobox', { name: 'Find a goal or project' })
    fireEvent.change(search, { target: { value: 'span' } })
    // Finished items aren't offered
    expect(await form.findByRole('option', { name: 'Learn Spanish' })).toBeInTheDocument()
    expect(form.queryByRole('option', { name: 'Old plan' })).toBeNull()
    fireEvent.click(form.getByRole('option', { name: 'Learn Spanish' }))
    expect(form.getByRole('button', { name: 'Unlink Learn Spanish' })).toBeInTheDocument()
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(expect.objectContaining({ goalIds: ['g1'] })),
    )
  })

  it('adds an all-day block, which needs no times', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()

    type_('Title', 'Trip', form)
    type_('Start date', '2026-12-06', form)
    fireEvent.click(form.getByRole('checkbox', { name: 'All day' }))
    // The times are not asked for, and the block lasts the whole of its days
    expect(form.queryByLabelText('Start time')).toBeNull()
    expect(form.queryByLabelText('End time')).toBeNull()
    type_('End date', '2026-12-08', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({
          startDate: '2026-12-06',
          startTime: '00:00',
          endDate: '2026-12-08',
          endTime: '23:59',
        }),
      ),
    )
  })

  it('brings the times back when all day is switched off', async () => {
    await open()
    const form = await openForm()

    fireEvent.click(form.getByRole('checkbox', { name: 'All day' }))
    fireEvent.click(form.getByRole('checkbox', { name: 'All day' }))

    expect(form.getByLabelText('Start time')).toHaveValue('')
    expect(form.getByLabelText('End time')).toHaveValue('')
  })

  it('has no Completion for a type that completes by itself', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()
    expect(form.getByRole('group', { name: 'Completion' })).toBeInTheDocument()
    type_('Counts as done when', 'goal', form)

    type_('Type', 'appointments', form)
    expect(form.queryByRole('group', { name: 'Completion' })).toBeNull()
    type_('Title', 'Dentist', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    // Its goal is left behind, since it is never marked done by hand
    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({ typeId: 'appointments', completion: { kind: 'simple' } }),
      ),
    )
  })

  it('asks for the direction only for habits', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()
    expect(form.queryByRole('radio', { name: /Positive/ })).toBeNull()

    type_('Type', 'habits', form)
    expect(form.getByRole('radio', { name: /Positive/ })).toBeChecked()
    fireEvent.click(form.getByRole('radio', { name: /Negative/ }))
    type_('Title', 'Smoking', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({ typeId: 'habits', habitDirection: 'negative' }),
      ),
    )
  })

  it.each([
    ['asks for a title', {}, 'Enter a title'],
    [
      'rejects an end date without a start date',
      { Title: 'x', 'End date': '2026-12-06' },
      'Add a start date before an end date',
    ],
    [
      'rejects a block that ends before it starts',
      {
        Title: 'x',
        'Start date': '2026-12-06',
        'Start time': '10:00',
        'End time': '09:00',
      },
      'A block must end after it starts',
    ],
  ])('%s', async (_name, values, message) => {
    await open()
    const form = await openForm()

    Object.entries(values).forEach(([field, value]) => type_(field, value, form))
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(message)
    expect(blocksData.create).not.toHaveBeenCalled()
  })

  it('allows an overnight block', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()

    type_('Title', 'Night shift', form)
    type_('Start date', '2026-12-05', form)
    type_('Start time', '22:00', form)
    type_('End date', '2026-12-06', form)
    type_('End time', '06:00', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() => expect(blocksData.create).toHaveBeenCalled())
  })

  describe('start and end', () => {
    it('fills in the end 30 minutes after the start', async () => {
      await open()
      const form = await openForm()

      type_('Start date', '2026-12-06', form)
      type_('Start time', '23:45', form)

      expect(form.getByLabelText('End date')).toHaveValue('2026-12-07')
      expect(form.getByLabelText('End time')).toHaveValue('00:15')
    })

    it('uses the default duration from the settings', async () => {
      settingsData.getSettings.mockResolvedValue({
        defaultDurationMinutes: 45,
        defaultCategoryId: 'health',
      })
      await open()
      const form = await openForm()
      await vi.waitFor(() => expect(settingsData.getSettings).toHaveBeenCalled())

      type_('Start date', '2026-12-06', form)
      type_('Start time', '09:00', form)

      // It ends on the day it starts
      expect(form.getByLabelText('End date')).toHaveValue('2026-12-06')
      expect(form.getByLabelText('End time')).toHaveValue('09:45')
    })

    it('keeps the duration when the start moves, and lets the end be changed', async () => {
      await open()
      const form = await openForm()

      type_('Start date', '2026-12-06', form)
      type_('Start time', '09:00', form)
      type_('End date', '2026-12-06', form)
      type_('End time', '11:00', form)
      type_('Start date', '2026-12-06', form)
      type_('Start time', '13:00', form)

      expect(form.getByLabelText('End time')).toHaveValue('15:00')
    })

    it('moves the end date along with the start date, and keeps a longer stay', async () => {
      await open()
      const form = await openForm()

      type_('Start date', '2026-12-06', form)
      expect(form.getByLabelText('End date')).toHaveValue('2026-12-06')
      type_('End date', '2026-12-09', form)
      type_('Start date', '2026-12-10', form)

      expect(form.getByLabelText('End date')).toHaveValue('2026-12-13')
      type_('Start date', '', form)
      expect(form.getByLabelText('End date')).toHaveValue('')
    })

    it('clears both times with one button, and a start time needs a date', async () => {
      blocksData.create.mockResolvedValue(undefined)
      await open()
      const form = await openForm()
      type_('Title', 'Tidy up', form)

      type_('Start time', '09:00', form)
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))
      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Add a start date to go with the time',
      )

      type_('Start date', '2026-12-06', form)
      expect(form.getByLabelText('End time')).toHaveValue('09:30')
      fireEvent.click(form.getByRole('button', { name: 'Clear times' }))
      expect(form.getByLabelText('Start time')).toHaveValue('')
      expect(form.getByLabelText('End time')).toHaveValue('')
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({ startDate: '2026-12-06', startTime: null, endTime: null }),
        ),
      )
    })

    it('has no times when the block has no specific time', async () => {
      blocksData.create.mockResolvedValue(undefined)
      await open()
      const form = await openForm()

      type_('Title', 'Tidy up', form)
      type_('Start date', '2026-12-06', form)
      // With no time, the end date is the start date and there is no end time to fill in
      expect(form.getByLabelText('End date')).toHaveValue('2026-12-06')
      expect(form.getByLabelText('End time')).toHaveValue('')
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({
            startDate: '2026-12-06',
            endDate: '2026-12-06',
            startTime: null,
            endTime: null,
          }),
        ),
      )
    })
  })

  describe('title suggestions', () => {
    beforeEach(() => {
      suggestionsData.listTitles.mockResolvedValue([
        'Water plants',
        'Walk the dog',
        'Water plants',
        'Pay rent',
      ])
    })

    /** The titles in the suggestion list. The type menu has options of its own */
    async function suggested() {
      const list = await screen.findByRole('listbox')
      return within(list)
        .getAllByRole('option')
        .map((option) => option.textContent)
    }

    async function typeTitle(text: string) {
      await open()
      const form = await openForm()
      const input = form.getByLabelText('Title')
      fireEvent.focus(input)
      fireEvent.change(input, { target: { value: text } })
      return { form, input }
    }

    it('suggests titles of past blocks', async () => {
      await typeTitle('wa')

      expect(await suggested()).toEqual(['Water plants', 'Walk the dog'])
    })

    it('fills in the title when one is chosen', async () => {
      const { input } = await typeTitle('wa')

      fireEvent.click(
        within(await screen.findByRole('listbox')).getByRole('option', { name: 'Walk the dog' }),
      )

      expect(input).toHaveValue('Walk the dog')
      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('suggests nothing for a title that is already typed in full', async () => {
      await typeTitle('Pay rent')
      await vi.waitFor(() => expect(suggestionsData.listTitles).toHaveBeenCalled())

      expect(screen.queryByRole('listbox')).toBeNull()
    })

    it('removes a title from the suggestions', async () => {
      suggestionsData.hideTitle.mockResolvedValue(undefined)
      await typeTitle('wa')

      fireEvent.click(await screen.findByRole('button', { name: /Remove “Water plants”/ }))

      await vi.waitFor(() => expect(suggestionsData.hideTitle).toHaveBeenCalledWith('water plants'))
      // Reloads what was hidden
      await vi.waitFor(() => expect(suggestionsData.listHidden).toHaveBeenCalledTimes(2))
    })

    it('does not suggest titles that were removed', async () => {
      suggestionsData.listHidden.mockResolvedValue(['water plants'])
      await typeTitle('wa')

      expect(await suggested()).toEqual(['Walk the dog'])
    })

    it('works with the keyboard', async () => {
      suggestionsData.hideTitle.mockResolvedValue(undefined)
      const { input } = await typeTitle('wa')
      await screen.findByRole('listbox')

      // The first press highlights Water plants. Delete removes it
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Delete' })
      await vi.waitFor(() => expect(suggestionsData.hideTitle).toHaveBeenCalledWith('water plants'))
      // The removal finishes by refreshing the list and clearing the highlight
      await vi.waitFor(() => expect(input).not.toHaveAttribute('aria-activedescendant'))

      // Enter chooses the highlighted one instead of saving the form
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'ArrowDown' })
      fireEvent.keyDown(input, { key: 'Enter' })
      expect(input).toHaveValue('Walk the dog')
      expect(blocksData.create).not.toHaveBeenCalled()
    })

    it('closes with Escape', async () => {
      const { input } = await typeTitle('wa')
      await screen.findByRole('listbox')

      fireEvent.keyDown(input, { key: 'Escape' })

      expect(screen.queryByRole('listbox')).toBeNull()
    })
  })

  describe('repeating', () => {
    async function openRepeat(title = 'Habit') {
      await open()
      const form = await openForm()
      type_('Title', title, form)
      return form
    }

    async function saved(expected: object) {
      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(expect.objectContaining(expected)),
      )
    }

    const add = (form: ReturnType<typeof within>) =>
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    beforeEach(() => blocksData.create.mockResolvedValue(undefined))

    it('sets a habit up to use again, with no set schedule unless chosen', async () => {
      const form = await openRepeat()

      type_('Type', 'habits', form)
      expect(form.getByLabelText('Repeats')).toHaveValue('general')
      expect(form.queryByRole('option', { name: 'Does not repeat' })).not.toBeInTheDocument()
      add(form)

      await saved({ recurrence: { kind: 'general', frequencyId: null } })
    })

    it('repeats every 2 weeks on chosen days, until a date', async () => {
      const form = await openRepeat()

      type_('Start date', '2026-12-07', form)
      type_('Start time', '18:00', form)
      type_('Repeats', 'schedule', form)
      type_('Every', '2', form)
      type_('Unit', 'week', form)
      // Starts with the weekday of the start date (Monday)
      expect(form.getByRole('checkbox', { name: 'Mon' })).toBeChecked()
      fireEvent.click(form.getByRole('checkbox', { name: 'Wed' }))
      type_('Repeat until (optional)', '2027-03-01', form)
      add(form)

      await saved({
        recurrence: {
          kind: 'schedule',
          every: 2,
          unit: 'week',
          weekdays: ['MO', 'WE'],
          monthDay: 7,
        },
        repeatUntil: '2027-03-01',
      })
    })

    it('rejects a week with no days', async () => {
      const form = await openRepeat()

      type_('Repeats', 'schedule', form)
      type_('Unit', 'week', form)
      fireEvent.click(
        form.getByRole('checkbox', { name: /^(Mon|Tue|Wed|Thu|Fri|Sat|Sun)$/, checked: true }),
      )
      add(form)

      expect(await screen.findByRole('alert')).toHaveTextContent(
        'Choose at least one day of the week',
      )
    })

    it('uses the start date for the day of the month when it is set first', async () => {
      const form = await openRepeat()

      type_('Start date', '2026-12-15', form)
      type_('Start time', '09:00', form)
      type_('Repeats', 'schedule', form)
      type_('Unit', 'month', form)
      expect(form.getByLabelText('Day of the month')).toHaveValue('15')
      add(form)

      await saved({ recurrence: expect.objectContaining({ unit: 'month', monthDay: 15 }) })
    })

    it('uses today for the day of the month without a start date, and lets it be chosen', async () => {
      vi.useFakeTimers({ toFake: ['Date'], now: new Date(2026, 11, 3, 12) })
      try {
        const form = await openRepeat()

        type_('Repeats', 'schedule', form)
        type_('Unit', 'month', form)
        expect(form.getByLabelText('Day of the month')).toHaveValue('3')
        type_('Day of the month', '-1', form)
        // A chosen day stays when the start date changes
        type_('Start date', '2026-12-20', form)
        type_('Start time', '09:00', form)
        expect(form.getByLabelText('Day of the month')).toHaveValue('-1')
        add(form)

        await saved({ recurrence: expect.objectContaining({ monthDay: -1 }) })
      } finally {
        vi.useRealTimers()
      }
    })

    it('follows the start date until a day is chosen', async () => {
      const form = await openRepeat()

      type_('Repeats', 'schedule', form)
      type_('Unit', 'month', form)
      type_('Start date', '2026-12-09', form)
      type_('Start time', '09:00', form)

      expect(form.getByLabelText('Day of the month')).toHaveValue('9')
    })

    it('repeats a number of times per period', async () => {
      const form = await openRepeat('Drink water')

      type_('Repeats', 'per_period', form)
      type_('Times', '8', form)
      add(form)

      await saved({ recurrence: { kind: 'per_period', times: 8, period: 'day', countsBy: 'day' } })
    })

    it('asks how a habit done twice in a day counts toward its week', async () => {
      const form = await openRepeat('Run')

      type_('Type', 'habits', form)
      type_('Repeats', 'per_period', form)
      type_('Times', '3', form)
      // A count for each day needs no asking
      expect(form.queryByLabelText('Done more than once in a day')).not.toBeInTheDocument()
      type_('Per', 'week', form)
      expect(form.getByLabelText('Done more than once in a day')).toHaveValue('day')
      type_('Done more than once in a day', 'instance', form)
      add(form)

      await saved({
        recurrence: { kind: 'per_period', times: 3, period: 'week', countsBy: 'instance' },
      })
    })

    it('doesn’t ask for blocks other than habits', async () => {
      const form = await openRepeat('Water plants')

      type_('Repeats', 'per_period', form)
      type_('Per', 'week', form)

      expect(form.queryByLabelText('Done more than once in a day')).not.toBeInTheDocument()
    })

    it('repeats with a general frequency', async () => {
      const form = await openRepeat('Call a friend')

      type_('Repeats', 'general', form)
      add(form)
      expect(await screen.findByRole('alert')).toHaveTextContent('Choose how often it repeats')

      type_('How often', 'occasionally', form)
      add(form)

      await saved({ recurrence: { kind: 'general', frequencyId: 'occasionally' } })
    })

    it('needs a start time for hourly and a start date for yearly', async () => {
      const form = await openRepeat()

      type_('Repeats', 'schedule', form)
      type_('Unit', 'hour', form)
      add(form)
      expect(await screen.findByRole('alert')).toHaveTextContent('Set a start time')

      type_('Unit', 'year', form)
      add(form)
      expect(await screen.findByRole('alert')).toHaveTextContent('Set a start date')
      expect(blocksData.create).not.toHaveBeenCalled()
    })

    it('rejects a repeat end before the start', async () => {
      const form = await openRepeat()

      type_('Start date', '2026-12-07', form)
      type_('Start time', '09:00', form)
      type_('Repeats', 'schedule', form)
      type_('Repeat until (optional)', '2026-12-01', form)
      add(form)

      expect(await screen.findByRole('alert')).toHaveTextContent('cannot stop repeating before')
    })

    it('needs a start date to repeat on a schedule', async () => {
      const form = await openRepeat()

      type_('Repeats', 'schedule', form)
      add(form)

      expect(await form.findByRole('alert')).toHaveTextContent(
        'Set a start date for a block that repeats on a schedule',
      )
      expect(blocksData.create).not.toHaveBeenCalled()
    })

    it('has no repeat details for a one-time block', async () => {
      const form = await openRepeat()

      type_('Repeats', 'general', form)
      type_('Repeats', 'none', form)
      expect(form.queryByLabelText('Repeat until (optional)')).toBeNull()
      add(form)

      await saved({ recurrence: { kind: 'none' }, repeatUntil: null })
    })
  })

  describe('changing a repeating block that isn’t a habit', () => {
    const weekly = {
      ...block,
      id: 'w1',
      title: 'Standup',
      start_date: '2026-12-01',
      end_date: '2026-12-01',
      recurrence_kind: 'schedule',
      recurrence_rule: 'FREQ=WEEKLY;BYDAY=TU',
    }

    beforeEach(() => {
      blocksData.list.mockResolvedValue([weekly])
      blocksData.update.mockResolvedValue(undefined)
      blocksData.splitSeries.mockResolvedValue('w2')
      blocksData.get.mockResolvedValue({ ...weekly, id: 'w2', start_date: '2026-12-15' })
      blocksData.patch.mockResolvedValue(undefined)
      blocksData.recordsBefore.mockResolvedValue(0)
      blocksData.clearBefore.mockResolvedValue(undefined)
    })

    async function change(label: string, value: string) {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Edit Standup' }))
      const row = within(screen.getAllByRole('listitem')[0]!)
      await vi.waitFor(() => expect(row.getByLabelText(label)).toBeInTheDocument())
      type_(label, value, row)
      fireEvent.click(row.getByRole('button', { name: 'Save' }))
      return within(await screen.findByRole('dialog', { name: 'Change repeating block' }))
    }

    it('asks how far a change reaches, and offers all even for a new time', async () => {
      const ask = await change('Start time', '10:00')

      expect(ask.getByRole('button', { name: 'From this date onward' })).toBeInTheDocument()
      fireEvent.click(ask.getByRole('button', { name: 'All' }))

      await vi.waitFor(() =>
        expect(blocksData.update).toHaveBeenCalledWith(
          'w1',
          expect.objectContaining({ startTime: '10:00', startDate: '2026-12-01' }),
        ),
      )
      expect(blocksData.splitSeries).not.toHaveBeenCalled()
    })

    it('splits the block at the chosen date for a change from then on', async () => {
      const ask = await change('Title', 'Team standup')
      fireEvent.change(ask.getByLabelText('From'), { target: { value: '2026-12-15' } })
      fireEvent.click(ask.getByRole('button', { name: 'From this date onward' }))

      await vi.waitFor(() =>
        expect(blocksData.splitSeries).toHaveBeenCalledWith('w1', '2026-12-15'),
      )
      await vi.waitFor(() =>
        expect(blocksData.update).toHaveBeenCalledWith(
          'w2',
          expect.objectContaining({ title: 'Team standup' }),
        ),
      )
      expect(blocksData.update).not.toHaveBeenCalledWith('w1', expect.anything())
    })

    it('just moves the start, with no question, when nothing is left behind', async () => {
      blocksData.get.mockResolvedValue({ ...weekly, start_date: '2026-12-08' })
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Edit Standup' }))
      const row = within(screen.getAllByRole('listitem')[0]!)
      await vi.waitFor(() => expect(row.getByLabelText('Start date')).toBeInTheDocument())
      type_('Start date', '2026-12-08', row)
      fireEvent.click(row.getByRole('button', { name: 'Save' }))

      await vi.waitFor(() =>
        expect(blocksData.patch).toHaveBeenCalledWith('w1', {
          start_date: '2026-12-08',
          end_date: '2026-12-08',
        }),
      )
      expect(
        screen.queryByRole('dialog', { name: 'Change repeating block' }),
      ).not.toBeInTheDocument()
      expect(blocksData.splitSeries).not.toHaveBeenCalled()
      expect(blocksData.update).not.toHaveBeenCalled()
    })

    it('does not look for saved days when the start moves earlier', async () => {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Edit Standup' }))
      const row = within(screen.getAllByRole('listitem')[0]!)
      await vi.waitFor(() => expect(row.getByLabelText('Start date')).toBeInTheDocument())
      type_('Start date', '2026-11-24', row)
      fireEvent.click(row.getByRole('button', { name: 'Save' }))

      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalled())
      expect(blocksData.recordsBefore).not.toHaveBeenCalled()
    })

    it('asks what to do with saved days left behind by a later start', async () => {
      blocksData.recordsBefore.mockResolvedValue(3)
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Edit Standup' }))
      const row = within(screen.getAllByRole('listitem')[0]!)
      await vi.waitFor(() => expect(row.getByLabelText('Start date')).toBeInTheDocument())
      type_('Start date', '2026-12-08', row)
      fireEvent.click(row.getByRole('button', { name: 'Save' }))

      const ask = within(await screen.findByRole('dialog', { name: 'Move the start' }))
      expect(ask.getByText(/3 saved days and amounts/)).toBeInTheDocument()
      fireEvent.click(ask.getByRole('button', { name: 'Delete them' }))

      await vi.waitFor(() =>
        expect(blocksData.clearBefore).toHaveBeenCalledWith('w1', '2026-12-08'),
      )
      await vi.waitFor(() => expect(blocksData.patch).toHaveBeenCalled())
    })

    it('keeps the saved days when asked to, and asks the usual question for other changes', async () => {
      blocksData.recordsBefore.mockResolvedValue(1)
      blocksData.get.mockResolvedValue({ ...weekly, start_date: '2026-12-08' })
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Edit Standup' }))
      const row = within(screen.getAllByRole('listitem')[0]!)
      await vi.waitFor(() => expect(row.getByLabelText('Start date')).toBeInTheDocument())
      type_('Start date', '2026-12-08', row)
      type_('Title', 'Team standup', row)
      fireEvent.click(row.getByRole('button', { name: 'Save' }))

      fireEvent.click(
        await within(await screen.findByRole('dialog', { name: 'Move the start' })).findByRole(
          'button',
          { name: 'Keep them as history' },
        ),
      )
      // The start has moved, and the title still asks how far it reaches
      const reach = within(await screen.findByRole('dialog', { name: 'Change repeating block' }))
      expect(blocksData.clearBefore).not.toHaveBeenCalled()
      expect(blocksData.patch).toHaveBeenCalledWith(
        'w1',
        expect.objectContaining({ start_date: '2026-12-08' }),
      )
      fireEvent.click(reach.getByRole('button', { name: 'All' }))
      await vi.waitFor(() =>
        expect(blocksData.update).toHaveBeenCalledWith(
          'w1',
          expect.objectContaining({ title: 'Team standup', startDate: '2026-12-08' }),
        ),
      )
    })

    it('saves nothing when cancelled, or when nothing changed', async () => {
      const ask = await change('Title', 'Team standup')
      fireEvent.click(ask.getByRole('button', { name: 'Cancel' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was saved')
      expect(blocksData.update).not.toHaveBeenCalled()
    })
  })

  describe('changing a habit that has a history', () => {
    const habit = {
      ...unscheduled,
      id: 'h1',
      title: 'Read',
      type_id: 'habits',
      habit_direction: 'positive',
      recurrence_kind: 'general',
    }

    beforeEach(() => {
      blocksData.list.mockResolvedValue([habit])
      blocksData.versions.mockResolvedValue([habit])
      blocksData.hasRecords.mockResolvedValue(true)
      blocksData.update.mockResolvedValue(undefined)
      blocksData.splitSeries.mockResolvedValue('h1')
    })

    async function change(label: string, value: string) {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Edit Read' }))
      const row = within(screen.getAllByRole('listitem')[0]!)
      await vi.waitFor(() => expect(row.getByLabelText(label)).toBeInTheDocument())
      type_(label, value, row)
      fireEvent.click(row.getByRole('button', { name: 'Save' }))
      return within(await screen.findByRole('dialog', { name: 'Change habit' }))
    }

    it('asks how far a new name reaches', async () => {
      const ask = await change('Title', 'Read more')
      fireEvent.click(ask.getByRole('button', { name: 'All, past days too' }))

      await vi.waitFor(() =>
        expect(blocksData.update).toHaveBeenCalledWith(
          'h1',
          expect.objectContaining({ title: 'Read more' }),
        ),
      )
      expect(blocksData.splitSeries).not.toHaveBeenCalled()
    })

    it('offers a new time only from a date onward', async () => {
      const ask = await change('Start time', '07:00')
      expect(ask.queryByRole('button', { name: 'All, past days too' })).not.toBeInTheDocument()
      fireEvent.change(ask.getByLabelText('From'), { target: { value: '2026-12-15' } })
      fireEvent.click(ask.getByRole('button', { name: 'From this date onward' }))

      await vi.waitFor(() =>
        expect(blocksData.splitSeries).toHaveBeenCalledWith('h1', '2026-12-15'),
      )
      await vi.waitFor(() =>
        expect(blocksData.update).toHaveBeenCalledWith(
          'h1',
          expect.objectContaining({ startTime: '07:00' }),
        ),
      )
    })

    it('saves nothing when cancelled', async () => {
      const ask = await change('Title', 'Read more')
      fireEvent.click(ask.getByRole('button', { name: 'Cancel' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Nothing was saved')
      expect(blocksData.update).not.toHaveBeenCalled()
    })
  })

  describe('duplicating', () => {
    const copyRow = async (name: string) => {
      await open()
      await screen.findByText(name)
      click(`Duplicate ${name}`)
      return within(await screen.findByRole('dialog', { name: 'New block' }))
    }

    beforeEach(() => blocksData.create.mockResolvedValue('copy'))

    /** Lets the list of blocks with others inside arrive, since it decides what Duplicate asks */
    const settled = async () => {
      await vi.waitFor(() => expect(blocksData.directory).toHaveBeenCalled())
      await new Promise((resolve) => setTimeout(resolve, 30))
    }

    it('opens a copy in the new block form, with everything but its status', async () => {
      blocksData.list.mockResolvedValue([
        { ...block, status: 'completed', rating: 3, rating_of: 5 },
      ])
      const form = await copyRow('Dentist')

      expect(form.getByText(/A copy of “Dentist”/)).toBeInTheDocument()
      expect(form.getByLabelText('Title')).toHaveValue('Dentist')
      expect(form.getByLabelText('Start date')).toHaveValue('2026-12-05')
      expect(form.getByLabelText('Start time')).toHaveValue('09:00')
      // Nothing is saved until the copy is added
      expect(blocksData.create).not.toHaveBeenCalled()
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({
            title: 'Dentist',
            startDate: '2026-12-05',
            startTime: '09:00',
            tagIds: ['planning'],
            categoryIds: ['health'],
          }),
          undefined,
          undefined,
        ),
      )
      expect(blocksData.patch).not.toHaveBeenCalled()
    })

    it('asks about sub-blocks only when there are some, and copies them if told to', async () => {
      const child = { ...block, id: 'kid', title: 'Bring forms', parent_id: 'b1' }
      blocksData.directory.mockResolvedValue([{ id: 'kid', title: 'Bring forms', parent_id: 'b1' }])
      blocksData.listSubBlocks.mockResolvedValue([child])
      await open()
      await screen.findByText('Dentist')
      await settled()

      click('Duplicate Dentist')
      fireEvent.click(await screen.findByRole('button', { name: 'Yes, copy them' }))
      const form = within(await screen.findByRole('dialog', { name: 'New block' }))
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() => expect(blocksData.create).toHaveBeenCalledTimes(2))
      expect(blocksData.create).toHaveBeenLastCalledWith(
        expect.objectContaining({ title: 'Bring forms' }),
        'copy',
        { parent_day: undefined, follows_parent: undefined },
      )
    })

    it('can leave the sub-blocks out', async () => {
      blocksData.directory.mockResolvedValue([{ id: 'kid', title: 'Bring forms', parent_id: 'b1' }])
      await open()
      await screen.findByText('Dentist')
      await settled()

      click('Duplicate Dentist')
      fireEvent.click(await screen.findByRole('button', { name: 'No, only this block' }))
      const form = within(await screen.findByRole('dialog', { name: 'New block' }))
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() => expect(blocksData.create).toHaveBeenCalledTimes(1))
    })

    it('copies a habit without the dates its records began from', async () => {
      blocksData.list.mockResolvedValue([
        {
          ...unscheduled,
          id: 'h',
          title: 'Read',
          type_id: 'habits',
          habit_direction: 'positive',
          recurrence_kind: 'general',
          start_date: '2026-12-01',
        },
      ])
      const form = await copyRow('Read')

      expect(form.getByLabelText('Start date')).toHaveValue('')
    })
  })

  describe('views', () => {
    const urgent = {
      ...block,
      id: 'u',
      title: 'Pay rent',
      priority_id: 'high',
      category_ids: ['health'],
    }
    const plain = { ...unscheduled, id: 'p', title: 'Sort photos', category_ids: [] }
    const done = { ...block, id: 'd', title: 'Old job', status: 'completed' }

    beforeEach(() => {
      blocksData.list.mockResolvedValue([urgent, plain, done])
    })

    const pick = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

    it('shows cards in groups, leaving finished blocks out unless asked', async () => {
      await open()
      await screen.findByText('Pay rent')

      pick('Cards')
      fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'category' } })

      expect(blocksData.list).toHaveBeenLastCalledWith('latest', 300, {}, 'active', 'newest')
      const health = within(await screen.findByRole('region', { name: 'Health' }))
      expect(health.getByRole('button', { name: /Pay rent/ })).toBeInTheDocument()
      expect(
        within(screen.getByRole('region', { name: 'No category' })).getByText('Sort photos'),
      ).toBeInTheDocument()
      expect(screen.queryByText('Old job')).not.toBeInTheDocument()

      fireEvent.click(screen.getByLabelText('Show finished'))
      expect(screen.getByText('Old job')).toBeInTheDocument()
    })

    describe('choosing blocks', () => {
      const shiftClick = (name: RegExp) =>
        fireEvent.click(screen.getByRole('button', { name }), { shiftKey: true })

      it('chooses cards with shift and click, and then with a plain tap', async () => {
        await open()
        await screen.findByText('Pay rent')
        pick('Cards')
        await screen.findByRole('button', { name: /Pay rent/ })

        shiftClick(/Pay rent/)
        const bar = screen.getByRole('toolbar', { name: 'Chosen blocks' })
        expect(within(bar).getByText('1 chosen')).toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: /Sort photos/ }))

        expect(within(bar).getByText('2 chosen')).toBeInTheDocument()
        expect(screen.queryByRole('dialog', { name: 'Edit block' })).not.toBeInTheDocument()
      })

      it('has no save, except on the board', async () => {
        await open()
        await screen.findByText('Pay rent')
        pick('Cards')
        await screen.findByRole('button', { name: /Pay rent/ })
        shiftClick(/Pay rent/)

        expect(screen.queryByRole('button', { name: 'Save' })).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))
        pick('Board')
        await screen.findByRole('button', { name: /Pay rent/ })
        shiftClick(/Pay rent/)

        expect(screen.getByRole('button', { name: 'Save' })).toBeDisabled()
      })

      it('archives the chosen blocks', async () => {
        await open()
        await screen.findByText('Pay rent')
        pick('Cards')
        await screen.findByRole('button', { name: /Pay rent/ })
        shiftClick(/Pay rent/)
        fireEvent.click(screen.getByRole('button', { name: /Sort photos/ }))

        fireEvent.click(screen.getByRole('button', { name: 'Archive' }))

        await vi.waitFor(() => {
          expect(blocksData.archive).toHaveBeenCalledWith('u', true)
          expect(blocksData.archive).toHaveBeenCalledWith('p', true)
        })
        expect(screen.queryByRole('toolbar', { name: 'Chosen blocks' })).not.toBeInTheDocument()
      })

      it('restores archived blocks instead', async () => {
        await open()
        await screen.findByText('Pay rent')
        pick('Archived')
        pick('Cards')
        await screen.findByRole('button', { name: /Pay rent/ })
        shiftClick(/Pay rent/)

        fireEvent.click(screen.getByRole('button', { name: 'Restore' }))

        await vi.waitFor(() => expect(blocksData.archive).toHaveBeenCalledWith('u', false))
      })

      it('asks before deleting, and offers sub-blocks only when a chosen block has some', async () => {
        blocksData.directory.mockResolvedValue([{ id: 'kid', title: 'Call', parent_id: 'p' }])
        await open()
        await screen.findByText('Pay rent')
        pick('Cards')
        await screen.findByRole('button', { name: /Pay rent/ })
        shiftClick(/Pay rent/)

        fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(screen.getByText(/Delete this block/)).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Delete with sub-blocks' })).toBeNull()
        expect(blocksData.remove).not.toHaveBeenCalled()
        fireEvent.click(screen.getByRole('button', { name: 'Keep' }))

        shiftClick(/Sort photos/)
        await vi.waitFor(() => expect(screen.getByText('2 chosen')).toBeInTheDocument())
        fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
        expect(
          await screen.findByRole('button', { name: 'Delete with sub-blocks' }),
        ).toBeInTheDocument()
      })

      it('deletes the chosen blocks, with or without their sub-blocks', async () => {
        blocksData.directory.mockResolvedValue([{ id: 'kid', title: 'Call', parent_id: 'p' }])
        await open()
        await screen.findByText('Pay rent')
        pick('Cards')
        await screen.findByRole('button', { name: /Pay rent/ })
        shiftClick(/Sort photos/)
        fireEvent.click(screen.getByRole('button', { name: 'Delete' }))

        fireEvent.click(await screen.findByRole('button', { name: 'Delete with sub-blocks' }))

        await vi.waitFor(() => expect(blocksData.removeTree).toHaveBeenCalledWith('p'))
        expect(blocksData.remove).not.toHaveBeenCalled()
      })

      it('hides the buttons of the rows while choosing in the list', async () => {
        await open()
        await screen.findByText('Pay rent')
        expect(screen.getByRole('button', { name: 'Delete Pay rent' })).toBeInTheDocument()

        fireEvent.click(screen.getByText('Pay rent'), { shiftKey: true })

        expect(screen.getByRole('toolbar', { name: 'Chosen blocks' })).toBeInTheDocument()
        expect(screen.queryByRole('button', { name: 'Delete Pay rent' })).not.toBeInTheDocument()
        fireEvent.click(screen.getByRole('button', { name: 'Sort photos' }))
        expect(screen.getByText('2 chosen')).toBeInTheDocument()
      })
    })

    it('opens a card in the block’s dialog', async () => {
      blocksData.get.mockResolvedValue(urgent)
      await open()
      await screen.findByText('Pay rent')
      pick('Cards')

      fireEvent.click(await screen.findByRole('button', { name: /Pay rent/ }))

      expect(await screen.findByRole('dialog', { name: 'Edit block' })).toBeInTheDocument()
    })

    it('gives the board a column for each priority, even an empty one', async () => {
      await open()
      await screen.findByText('Pay rent')

      pick('Board')

      expect(await screen.findByRole('region', { name: 'High' })).toBeInTheDocument()
      expect(screen.getByRole('region', { name: 'None' })).toBeInTheDocument()
      expect(
        within(screen.getByRole('region', { name: 'High' })).getByText('Pay rent'),
      ).toBeInTheDocument()
    })

    it('finds blocks that are missing a category, priority or schedule', async () => {
      await open()
      await screen.findByText('Pay rent')

      pick('Unorganized')

      // Pay rent has all three, so only the bare one is left
      expect(await screen.findByText('Sort photos')).toBeInTheDocument()
      expect(screen.queryByText('Pay rent')).not.toBeInTheDocument()
      fireEvent.click(screen.getByLabelText('No category'))
      fireEvent.click(screen.getByLabelText('No priority'))
      fireEvent.click(screen.getByLabelText('No schedule'))
      expect(await screen.findByText('Every block is organized.')).toBeInTheDocument()
    })

    it('sorts open blocks into the matrix by priority and date', async () => {
      const today = new Date()
      const on = (days: number) => {
        const date = new Date(today)
        date.setDate(date.getDate() + days)
        return date.toISOString().slice(0, 10)
      }
      blocksData.list.mockResolvedValue([
        { ...urgent, start_date: on(1), end_date: on(1) },
        { ...urgent, id: 'p2', title: 'Plan holiday', start_date: on(30), end_date: on(30) },
        { ...plain, id: 'q', title: 'Reply to email', priority_id: 'none', start_date: on(0) },
        { ...plain, id: 'l', title: 'Sort photos' },
        done,
      ])
      await open()
      await screen.findByText('Pay rent')

      pick('Matrix')

      const section = (name: string) => within(screen.getByRole('region', { name }))
      expect(await screen.findByRole('region', { name: 'Do first' })).toBeInTheDocument()
      expect(section('Do first').getByText('Pay rent')).toBeInTheDocument()
      expect(section('Plan').getByText('Plan holiday')).toBeInTheDocument()
      expect(section('Quick or hand off').getByText('Reply to email')).toBeInTheDocument()
      expect(section('Later').getByText('Sort photos')).toBeInTheDocument()
      expect(screen.queryByText('Old job')).not.toBeInTheDocument()
    })

    it('lists dated blocks by day on the timeline, labeled with their group', async () => {
      blocksData.listDated.mockResolvedValue([
        { ...urgent, start_date: '2030-03-04' },
        { ...block, id: 'x', title: 'Dentist', start_date: '2030-03-06' },
      ])
      await open()
      await screen.findByText('Pay rent')

      pick('Timeline')
      fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'category' } })

      expect(await screen.findByText('Pay rent')).toBeInTheDocument()
      const days = screen.getAllByRole('region').map((item) => item.getAttribute('aria-label'))
      expect(days.findIndex((name) => name?.includes('March 4'))).toBeGreaterThanOrEqual(0)
      expect(days.findIndex((name) => name?.includes('March 4'))).toBeLessThan(
        days.findIndex((name) => name?.includes('March 6')),
      )
      expect(blocksData.listDated).toHaveBeenCalled()
      expect(screen.getAllByText('Health').length).toBeGreaterThan(0)
    })

    it('draws bars for dated blocks on the Gantt chart, and opens one', async () => {
      blocksData.get.mockResolvedValue(urgent)
      blocksData.listForRange.mockResolvedValue([
        { ...urgent, start_date: toDay(new Date()), end_date: toDay(new Date()) },
      ])
      await open()
      await screen.findByText('Pay rent')

      pick('Gantt')

      fireEvent.click(await screen.findByRole('button', { name: 'Pay rent on the chart' }))
      expect(await screen.findByRole('dialog', { name: 'Edit block' })).toBeInTheDocument()
    })

    it('saves the order chosen for groups', async () => {
      settingsData.saveSettings.mockResolvedValue(undefined)
      templatesData.categories.list.mockResolvedValue([
        label('health', 'Health', 'green'),
        label('work', 'Work', 'blue'),
      ])
      await open()
      await screen.findByText('Pay rent')

      pick('Cards')
      fireEvent.change(screen.getByLabelText('Group by'), { target: { value: 'category' } })
      pick('Order groups')
      fireEvent.click(await screen.findByRole('button', { name: 'Move Work up' }))

      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({
          groupOrder: { category: ['work', 'health'] },
        }),
      )
    })
  })

  describe('completion', () => {
    beforeEach(() => blocksData.create.mockResolvedValue(undefined))

    it('saves a goal with an amount and unit', async () => {
      await open()
      const form = await openForm()

      type_('Title', 'Run', form)
      type_('Counts as done when', 'goal', form)
      type_('Goal', '2.5', form)
      type_('Goal unit', 'km', form)
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({ completion: { kind: 'goal', amount: 2.5, unit: 'km' } }),
        ),
      )
    })

    it.each([
      ['asks for an amount', { 'Goal unit': 'km' }, 'Enter the goal amount'],
      ['asks for a unit', { Goal: '2' }, 'Enter a unit'],
      ['rejects zero', { Goal: '0', 'Goal unit': 'km' }, 'more than 0'],
    ])('%s', async (_name, values, message) => {
      await open()
      const form = await openForm()

      type_('Title', 'Run', form)
      type_('Counts as done when', 'goal', form)
      Object.entries(values).forEach(([field, value]) => type_(field, value, form))
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      expect(await screen.findByRole('alert')).toHaveTextContent(message)
      expect(blocksData.create).not.toHaveBeenCalled()
    })
  })

  it('shows how a block repeats and its goal', async () => {
    blocksData.list.mockResolvedValue([
      {
        ...block,
        recurrence_kind: 'schedule',
        recurrence_rule: 'FREQ=WEEKLY;INTERVAL=2;BYDAY=MO,WE',
        repeat_until: '2027-03-01',
        completion_kind: 'goal',
        goal_amount: 2.5,
        goal_unit: 'km',
      },
    ])
    await open()

    const item = within((await screen.findByText('Dentist')).closest('li')!)
    expect(item.getByText(/Every 2 weeks on Mon, Wed until/)).toBeInTheDocument()
    expect(item.getByText(/Goal: 2.5 km/)).toBeInTheDocument()
  })

  it('shows the saved repeat when changing a block', async () => {
    blocksData.list.mockResolvedValue([
      { ...block, recurrence_kind: 'per_period', times_per_period: 3, period: 'week' },
    ])
    await open()
    await screen.findByText('Dentist')

    click('Edit Dentist')
    const row = within(screen.getAllByRole('listitem')[0]!)

    expect(row.getByLabelText('Repeats')).toHaveValue('per_period')
    expect(row.getByLabelText('Times')).toHaveValue(3)
    expect(row.getByLabelText('Per')).toHaveValue('week')
  })

  it('keeps the times of a postponed block when it is edited, and gives it a new date', async () => {
    blocksData.update.mockResolvedValue(undefined)
    blocksData.list.mockResolvedValue([
      block,
      { ...unscheduled, start_time: '22:00:00', end_time: '06:00:00', time_zone: 'UTC' },
    ])
    await open()
    await screen.findByText('Buy milk')

    click('Edit Buy milk')
    const row = within(screen.getByRole('button', { name: 'Save' }).closest('li')!)
    // The times stay in their fields, and the block waits for a date
    expect(row.getByLabelText('Start date')).toHaveValue('')
    expect(row.getByLabelText('Start time')).toHaveValue('22:00')
    expect(row.getByText(/No date yet/)).toBeInTheDocument()
    fireEvent.change(row.getByLabelText('Start date'), { target: { value: '2026-12-10' } })

    expect(row.getByLabelText('Start time')).toHaveValue('22:00')
    // The times cross midnight, so it ends the next day
    expect(row.getByLabelText('End date')).toHaveValue('2026-12-11')
    expect(row.getByLabelText('End time')).toHaveValue('06:00')
  })

  it('changes a block', async () => {
    blocksData.update.mockResolvedValue(undefined)
    await open()
    await screen.findByText('Dentist')

    click('Edit Dentist')
    const row = within(screen.getAllByRole('listitem')[0]!)
    expect(row.getByLabelText('Start date')).toHaveValue('2026-12-05')
    expect(row.getByLabelText('Start time')).toHaveValue('09:00')
    expect(row.getByLabelText('End date')).toHaveValue('2026-12-05')
    expect(row.getByLabelText('End time')).toHaveValue('09:30')
    type_('Title', 'Dentist visit', row)
    fireEvent.click(row.getByRole('button', { name: 'Remove tag planning' }))
    fireEvent.click(row.getByRole('button', { name: 'Save' }))

    await vi.waitFor(() =>
      expect(blocksData.update).toHaveBeenCalledWith(
        'b1',
        expect.objectContaining({
          title: 'Dentist visit',
          typeId: 'appointments',
          startTime: '09:00',
          tagIds: [],
          categoryIds: ['health'],
        }),
      ),
    )
  })

  it('asks about sub-blocks when deleting a parent', async () => {
    blocksData.directory.mockResolvedValue([{ id: 'x', title: 'Sub', parent_id: 'b1' }])
    blocksData.removeTree.mockResolvedValue(undefined)
    await open()
    await screen.findByText('Dentist')
    await vi.waitFor(() => expect(blocksData.directory).toHaveBeenCalled())

    click('Delete Dentist')
    fireEvent.click(await screen.findByRole('button', { name: 'Delete with sub-blocks' }))

    await vi.waitFor(() => expect(blocksData.removeTree).toHaveBeenCalledWith('b1'))
    expect(blocksData.remove).not.toHaveBeenCalled()
  })

  it('opens the sub-blocks and related blocks of a block', async () => {
    blocksData.get.mockResolvedValue(block)
    await open()
    await screen.findByText('Dentist')

    click('Sub-blocks and related blocks of Dentist')

    const dialog = within(await screen.findByRole('dialog', { name: 'Edit block' }))
    expect(await dialog.findByRole('button', { name: 'New sub-block' })).toBeInTheDocument()
  })

  it('asks before deleting a block', async () => {
    blocksData.remove.mockResolvedValue(undefined)
    await open()
    await screen.findByText('Dentist')

    click('Delete Dentist')
    expect(blocksData.remove).not.toHaveBeenCalled()
    click('Confirm delete')

    await vi.waitFor(() => expect(blocksData.remove).toHaveBeenCalledWith('b1'))
  })

  it('says when there are no blocks', async () => {
    blocksData.list.mockResolvedValue([])
    await open()

    expect(await screen.findByText('No blocks yet.')).toBeInTheDocument()
  })
})
