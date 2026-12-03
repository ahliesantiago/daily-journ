import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, blocksData, settingsData, templatesData } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => ({
  fallbackDuration: 30,
  ...(await import('../test/mockData')).settingsData,
}))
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
    settingsData.getSettings.mockResolvedValue({ defaultDurationMinutes: 30 })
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
    type_('Start', '2026-12-06T06:30', form)
    type_('End', '2026-12-06T07:15', form)
    fireEvent.click(form.getByRole('checkbox', { name: 'Health' }))
    fireEvent.click(form.getByRole('checkbox', { name: 'planning' }))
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
      { Title: 'x', End: '2026-12-06T10:00' },
      'Add a start date before an end date',
    ],
    [
      'rejects a block that ends before it starts',
      { Title: 'x', Start: '2026-12-06T10:00', End: '2026-12-06T09:00' },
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
    type_('Start', '2026-12-05T22:00', form)
    type_('End', '2026-12-06T06:00', form)
    fireEvent.click(form.getByRole('button', { name: 'Add block' }))

    await vi.waitFor(() => expect(blocksData.create).toHaveBeenCalled())
  })

  describe('start and end', () => {
    it('fills in the end 30 minutes after the start', async () => {
      await open()
      const form = await openForm()

      type_('Start', '2026-12-06T23:45', form)

      expect(form.getByLabelText('End')).toHaveValue('2026-12-07T00:15')
    })

    it('uses the default duration from the settings', async () => {
      settingsData.getSettings.mockResolvedValue({ defaultDurationMinutes: 45 })
      await open()
      const form = await openForm()
      await vi.waitFor(() => expect(settingsData.getSettings).toHaveBeenCalled())

      type_('Start', '2026-12-06T09:00', form)

      expect(form.getByLabelText('End')).toHaveValue('2026-12-06T09:45')
    })

    it('keeps the duration when the start moves, and lets the end be changed', async () => {
      await open()
      const form = await openForm()

      type_('Start', '2026-12-06T09:00', form)
      type_('End', '2026-12-06T11:00', form)
      type_('Start', '2026-12-06T13:00', form)

      expect(form.getByLabelText('End')).toHaveValue('2026-12-06T15:00')
    })

    it('has no times when the block has no specific time', async () => {
      blocksData.create.mockResolvedValue(undefined)
      await open()
      const form = await openForm()

      fireEvent.click(form.getByRole('checkbox', { name: 'No specific time' }))
      type_('Title', 'Tidy up', form)
      type_('Start', '2026-12-06', form)
      expect(form.getByLabelText('End')).toHaveValue('')
      fireEvent.click(form.getByRole('button', { name: 'Add block' }))

      await vi.waitFor(() =>
        expect(blocksData.create).toHaveBeenCalledWith(
          expect.objectContaining({
            startDate: '2026-12-06',
            endDate: null,
            startTime: null,
            endTime: null,
          }),
        ),
      )
    })
  })

  it('changes a block', async () => {
    blocksData.update.mockResolvedValue(undefined)
    await open()
    await screen.findByText('Dentist')

    click('Edit Dentist')
    const row = within(screen.getAllByRole('listitem')[0]!)
    expect(row.getByLabelText('Start')).toHaveValue('2026-12-05T09:00')
    expect(row.getByLabelText('End')).toHaveValue('2026-12-05T09:30')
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
