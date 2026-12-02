import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, blocksData, templatesData } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/blocks', async () => ({ blocks: (await import('../test/mockData')).blocksData }))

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
  category_ids: [],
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

describe('Blocks', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    templatesData.types.list.mockResolvedValue([
      type('tasks', 'Tasks'),
      type('habits', 'Habits'),
      type('appointments', 'Appointments'),
    ])
    templatesData.priorities.list.mockResolvedValue([
      priority('high', 'High', 1),
      priority('none', 'None', 2, true),
    ])
    templatesData.tags.list.mockResolvedValue([label('planning', 'planning', 'blue')])
    templatesData.categories.list.mockResolvedValue([label('health', 'Health', 'green')])
    blocksData.list.mockResolvedValue([block, unscheduled])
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
    expect(blocksData.list).toHaveBeenCalledWith('latest')
  })

  it('filters to blocks without a date', async () => {
    await open()
    await screen.findByText('Dentist')

    click('Unscheduled')

    await vi.waitFor(() => expect(blocksData.list).toHaveBeenCalledWith('unscheduled'))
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
        tagIds: [],
        categoryIds: [],
      }),
    )
    // Closes the form and reloads the list
    await vi.waitFor(() => expect(screen.queryByRole('region', { name: 'Add a block' })).toBeNull())
    expect(blocksData.list).toHaveBeenCalledTimes(2)
  })

  it('adds a scheduled block with a priority, tag and category', async () => {
    blocksData.create.mockResolvedValue(undefined)
    await open()
    const form = await openForm()

    type_('Title', 'Run', form)
    type_('Priority', 'high', form)
    type_('Start date', '2026-12-06', form)
    type_('Start time', '06:30', form)
    type_('End time', '07:15', form)
    fireEvent.click(form.getByRole('checkbox', { name: 'Health' }))
    fireEvent.click(form.getByRole('checkbox', { name: 'planning' }))
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() =>
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({
          priorityId: 'high',
          startDate: '2026-12-06',
          startTime: '06:30',
          endTime: '07:15',
          tagIds: ['planning'],
          categoryIds: ['health'],
        }),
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
      'rejects an end time without a start time',
      { Title: 'x', 'End time': '10:00' },
      'Add a start time before an end time',
    ],
    [
      'rejects a block that ends before it starts',
      { Title: 'x', 'Start time': '10:00', 'End time': '09:00' },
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
    type_('End date', '2026-12-06', form)
    type_('Start time', '22:00', form)
    type_('End time', '06:00', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() => expect(blocksData.create).toHaveBeenCalled())
  })

  it('changes a block', async () => {
    blocksData.update.mockResolvedValue(undefined)
    await open()
    await screen.findByText('Dentist')

    click('Edit Dentist')
    const row = within(screen.getAllByRole('listitem')[0]!)
    expect(row.getByLabelText('Start time')).toHaveValue('09:00')
    type_('Title', 'Dentist visit', row)
    fireEvent.click(row.getByRole('checkbox', { name: 'planning' }))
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
