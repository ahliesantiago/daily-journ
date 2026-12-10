import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  account,
  blocksData,
  relationsData,
  schedulesData,
  settingsData,
  suggestionsData,
  templatesData,
  testSettings,
} from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/suggestions', async () => (await import('../test/mockData')).suggestionsData)
vi.mock('@/data/schedules', async () => (await import('../test/mockData')).schedulesData)
vi.mock('@/data/blocks', async () => {
  const mocks = await import('../test/mockData')
  return { blocks: mocks.blocksData, relations: mocks.relationsData }
})

const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const entry = (id: string, changes: object) => ({
  id,
  template_id: 't1',
  block_id: null,
  title: null,
  type_id: null,
  priority_id: null,
  description: '',
  tag_ids: [],
  category_ids: [],
  start_time: null,
  duration_minutes: null,
  ...stamps,
  ...changes,
})
const read = entry('e1', {
  title: 'Read',
  type_id: 'tasks',
  start_time: '07:00:00',
  duration_minutes: 20,
})
const gymEntry = entry('e2', { block_id: 'gym', start_time: '08:00:00' })
const morning = {
  id: 't1',
  name: 'Morning',
  description: 'Start well',
  group_id: 'rest',
  entries: [read, gymEntry],
}
const gym = {
  id: 'gym',
  title: 'Gym',
  type_id: 'tasks',
  start_date: '2026-12-07',
  end_date: '2026-12-07',
  start_time: '18:00:00',
  end_time: '19:00:00',
  status: null,
  pane_position: null,
  parent_id: null,
  tag_ids: [],
  category_ids: [],
  recurrence_kind: 'schedule',
  recurrence_rule: 'FREQ=WEEKLY;BYDAY=MO',
  repeat_until: null,
  occurrences: [],
}

const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const type = (label: string, value: string, scope: Pick<typeof screen, 'getByLabelText'>) =>
  fireEvent.change(scope.getByLabelText(label), { target: { value } })

describe('Schedules', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    // The Backlog under the Daily view
    blocksData.listOverdue.mockResolvedValue([])
    blocksData.listForRange.mockResolvedValue([])
    blocksData.listFloating.mockResolvedValue([])
    localStorage.clear()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    settingsData.getSettings.mockResolvedValue(testSettings)
    suggestionsData.listTitles.mockResolvedValue([])
    suggestionsData.listHidden.mockResolvedValue([])
    templatesData.types.list.mockResolvedValue([
      { id: 'tasks', name: 'Tasks', description: '', is_default: true, ...stamps },
    ])
    templatesData.priorities.list.mockResolvedValue([])
    templatesData.tags.list.mockResolvedValue([])
    templatesData.categories.list.mockResolvedValue([])
    templatesData.frequencies.list.mockResolvedValue([])
    schedulesData.focusGroups.list.mockResolvedValue([{ id: 'rest', name: 'Rest', ...stamps }])
    schedulesData.schedules.list.mockResolvedValue([morning])
    blocksData.directory.mockResolvedValue([{ id: 'gym', title: 'Gym', parent_id: null }])
    blocksData.listPlannable.mockResolvedValue([gym])
    blocksData.listByIds.mockResolvedValue([gym])
    blocksData.listForDay.mockResolvedValue([])
    blocksData.list.mockResolvedValue([])
    blocksData.listAdded.mockResolvedValue([])
    blocksData.listSubBlocks.mockResolvedValue([])
    relationsData.list.mockResolvedValue([])
  })

  describe('on the Templates page', () => {
    async function open(path = '/templates/schedule-templates') {
      renderApp(path)
      await screen.findByRole('navigation', { name: 'Sidebar' })
    }

    it('lists schedules under their focus or mood', async () => {
      await open()

      const rest = within(await screen.findByRole('region', { name: 'Rest' }))
      expect(rest.getByText('Morning')).toBeInTheDocument()
      expect(rest.getByRole('button', { name: 'Entries of Morning' })).toHaveTextContent(
        'Entries (2)',
      )
    })

    it('adds a schedule in a group', async () => {
      schedulesData.schedules.create.mockResolvedValue(undefined)
      await open()
      await screen.findByText('Morning')
      const form = within(screen.getByRole('region', { name: 'Add a schedule' }))

      type('Name', ' Evening ', form)
      type('Focus or mood', 'rest', form)
      fireEvent.click(form.getByRole('button', { name: 'Add schedule' }))

      await vi.waitFor(() =>
        expect(schedulesData.schedules.create).toHaveBeenCalledWith({
          name: 'Evening',
          description: '',
          group_id: 'rest',
        }),
      )
    })

    it('shows the entries of a schedule', async () => {
      await open()
      fireEvent.click(await screen.findByRole('button', { name: 'Entries of Morning' }))

      const list = within(await screen.findByRole('list', { name: 'Entries' }))
      expect(list.getByText('Read')).toBeInTheDocument()
      await vi.waitFor(() => expect(list.getByText('Gym')).toBeInTheDocument())
      expect(list.getByText(/Repeating block/)).toBeInTheDocument()
      expect(screen.getByRole('link', { name: 'All schedules' })).toBeInTheDocument()
    })

    async function addForm() {
      await open('/templates/schedule-templates?template=t1')
      return within(await screen.findByRole('region', { name: 'Add an entry' }))
    }

    it('adds a new entry', async () => {
      schedulesData.schedules.addEntry.mockResolvedValue(undefined)
      const form = await addForm()

      type('Title', 'Journal', form)
      type('Start time (optional)', '07:30', form)
      type('Length in minutes (optional)', '15', form)
      fireEvent.click(form.getByRole('button', { name: 'Icon None' }))
      const picker = within(await screen.findByRole('dialog', { name: 'Choose icon' }))
      fireEvent.click(picker.getByRole('button', { name: 'Notebook' }))
      fireEvent.click(form.getByRole('button', { name: 'Add entry' }))

      await vi.waitFor(() =>
        expect(schedulesData.schedules.addEntry).toHaveBeenCalledWith('t1', {
          title: 'Journal',
          type_id: 'tasks',
          priority_id: null,
          description: '',
          tag_ids: [],
          category_ids: [],
          icon: 'notebook-pen',
          start_time: '07:30',
          duration_minutes: 15,
        }),
      )
    })

    it('adds one of the repeating blocks, without a time', async () => {
      schedulesData.schedules.addEntry.mockResolvedValue(undefined)
      const form = await addForm()

      fireEvent.click(form.getByRole('radio', { name: /A repeating block of mine/ }))
      fireEvent.click(form.getByRole('button', { name: 'Add entry' }))
      expect(await screen.findByRole('alert')).toHaveTextContent('Choose a block')

      await form.findByRole('option', { name: 'Gym' })
      type('Block', 'gym', form)
      fireEvent.click(form.getByRole('button', { name: 'Add entry' }))

      await vi.waitFor(() =>
        expect(schedulesData.schedules.addEntry).toHaveBeenCalledWith('t1', {
          block_id: 'gym',
          start_time: null,
          duration_minutes: null,
        }),
      )
    })

    it('rejects a length that is too short', async () => {
      const form = await addForm()

      type('Title', 'x', form)
      type('Length in minutes (optional)', '2', form)
      fireEvent.click(form.getByRole('button', { name: 'Add entry' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Use at least 5 minutes')
      expect(schedulesData.schedules.addEntry).not.toHaveBeenCalled()
    })

    it('manages focus and mood groups', async () => {
      schedulesData.focusGroups.create.mockResolvedValue(undefined)
      await open('/templates/focus')
      await screen.findByText('Rest')

      fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Social' } })
      click('Add focus or mood')

      await vi.waitFor(() =>
        expect(schedulesData.focusGroups.create).toHaveBeenCalledWith('Social'),
      )
    })
  })

  describe('applying', () => {
    async function openPreview(day = '2026-12-08') {
      renderApp(`/calendar?date=${day}`)
      await screen.findByTestId('day-grid')
      await vi.waitFor(() =>
        expect(screen.getByRole('button', { name: 'Apply template' })).toBeEnabled(),
      )
      click('Apply template')
      const dialog = await screen.findByRole('dialog', { name: 'Apply a schedule' })
      fireEvent.click(await within(dialog).findByRole('button', { name: /^Morning/ }))
      await within(dialog).findByRole('list', { name: 'Entries to add' })
      return within(dialog)
    }

    beforeEach(() => {
      blocksData.create.mockResolvedValue(undefined)
      blocksData.addInstance.mockResolvedValue(undefined)
    })

    it('shows what would be added, at the schedule’s times', async () => {
      const dialog = await openPreview()

      expect(dialog.getByLabelText('Start at')).toHaveValue('07:00')
      expect(dialog.getByRole('checkbox', { name: /Read.*7:00.*7:20/ })).toBeChecked()
      expect(dialog.getByRole('checkbox', { name: /Gym.*8:00.*9:00/ })).toBeChecked()
    })

    it('adds the entries, shifted to the chosen start', async () => {
      const dialog = await openPreview()

      type('Start at', '09:00', dialog)
      fireEvent.click(dialog.getByRole('button', { name: 'Add 2 blocks' }))

      await vi.waitFor(() =>
        expect(blocksData.addInstance).toHaveBeenCalledWith('gym', '2026-12-08', '10:00', 60),
      )
      expect(blocksData.create).toHaveBeenCalledWith(
        expect.objectContaining({
          title: 'Read',
          startDate: '2026-12-08',
          startTime: '09:00',
          endTime: '09:20',
        }),
      )
      await vi.waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    })

    it('leaves out what is unticked', async () => {
      const dialog = await openPreview()

      fireEvent.click(dialog.getByRole('checkbox', { name: /Read/ }))
      fireEvent.click(dialog.getByRole('button', { name: 'Add 1 block' }))

      await vi.waitFor(() => expect(blocksData.addInstance).toHaveBeenCalled())
      expect(blocksData.create).not.toHaveBeenCalled()
    })

    it('leaves unticked a block that is already on the day, and flags overlaps', async () => {
      blocksData.listForDay.mockResolvedValue([
        {
          ...gym,
          id: 'other',
          title: 'Dentist',
          start_time: '07:00:00',
          end_time: '07:30:00',
          recurrence_kind: 'none',
        },
      ])
      // 7 December is a Monday, when the gym block repeats
      const dialog = await openPreview('2026-12-07')

      expect(dialog.getByRole('checkbox', { name: /Gym/ })).not.toBeChecked()
      expect(dialog.getByText('Already on this day')).toBeInTheDocument()
      expect(dialog.getByText('Overlaps Dentist')).toBeInTheDocument()
    })

    it('shows a problem adding', async () => {
      blocksData.create.mockRejectedValue(new Error('Could not save'))
      const dialog = await openPreview()

      fireEvent.click(dialog.getByRole('button', { name: 'Add 2 blocks' }))

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not save')
    })

    it('points to the Templates page when there are no schedules', async () => {
      schedulesData.schedules.list.mockResolvedValue([])
      renderApp('/calendar?view=daily&date=2026-12-08')
      await screen.findByTestId('day-grid')
      await vi.waitFor(() =>
        expect(screen.getByRole('button', { name: 'Apply template' })).toBeEnabled(),
      )
      blocksData.listAdded.mockResolvedValue([])

      click('Apply template')

      expect(
        await screen.findByRole('link', { name: 'Make one under Templates' }),
      ).toBeInTheDocument()
    })
  })
})
