import { fireEvent, screen, within } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { account, schedulesData, settingsData, templatesData, testSettings } from '../test/mockData'
import { lightDevice, renderApp, session } from '../test/renderApp'

vi.mock('@/data/account', async () => (await import('../test/mockData')).account)
vi.mock('@/data/supabase', async () => (await import('../test/mockData')).database)
vi.mock('@/data/settings', async () => (await import('../test/mockData')).settingsData)
vi.mock('@/data/schedules', async () => (await import('../test/mockData')).schedulesData)
vi.mock('@/data/templates', async () => (await import('../test/mockData')).templatesData)

const stamps = { created_at: '', updated_at: '', user_id: 'u' }
const tag = (id: string, name: string, color = 'blue') => ({ id, name, color, ...stamps })
const priority = (id: string, name: string, position: number, is_none = false) => ({
  id,
  name,
  position,
  is_none,
  ...stamps,
})
const defaultType = {
  id: 't1',
  name: 'Tasks',
  description: 'Things to do',
  is_default: true,
  ...stamps,
}
const customType = { ...defaultType, id: 't2', name: 'Reminders', is_default: false }
const mood = {
  id: 'm1',
  name: 'Mood',
  kind: 'rating',
  rating_max: 5,
  unit: null,
  icon: 'smile',
  is_default: true,
  ...stamps,
}
const weight = { ...mood, id: 'm2', name: 'Weight', kind: 'number', rating_max: null, unit: 'kg' }
const steps = { ...weight, id: 'm3', name: 'Steps', unit: null, is_default: false }
const feeling = {
  ...steps,
  id: 'm4',
  name: 'Feeling',
  kind: 'choice',
  options: [
    { id: 1, label: 'Happy', color: 'amber' },
    { id: 2, label: 'Sad', color: 'blue' },
    { id: 3, label: 'Bored', color: 'gray', removed: true },
  ],
}

async function open(path: string) {
  renderApp(path)
  await screen.findByRole('navigation', { name: 'Sidebar' })
}

function type(label: string, value: string, scope: Pick<typeof screen, 'getByLabelText'> = screen) {
  fireEvent.change(scope.getByLabelText(label), { target: { value } })
}

const click = (name: string) => fireEvent.click(screen.getByRole('button', { name }))

describe('Templates', () => {
  beforeEach(() => {
    vi.resetAllMocks()
    vi.stubGlobal('matchMedia', lightDevice)
    account.watchSession.mockImplementation((onChange) => {
      onChange(session)
      return () => {}
    })
    account.getProfile.mockResolvedValue({ name: 'Sam', username: 'sam' })
    schedulesData.schedules.list.mockResolvedValue([])
    schedulesData.focusGroups.list.mockResolvedValue([])
    settingsData.getSettings.mockResolvedValue({ ...testSettings, defaultCategoryId: 'a' })
  })

  it('lists the sections, with a link back from each', async () => {
    await open('/templates')

    const list = await screen.findByRole('navigation', { name: 'Template lists' })
    expect(
      within(list)
        .getAllByRole('link')
        .map((link) => link.textContent),
    ).toEqual([
      expect.stringContaining('Schedules'),
      expect.stringContaining('Types'),
      expect.stringContaining('Metrics'),
      expect.stringContaining('Rating scales'),
      expect.stringContaining('Categories'),
      expect.stringContaining('Tags'),
      expect.stringContaining('Priorities'),
      expect.stringContaining('Frequencies'),
      expect.stringContaining('Focus and moods'),
    ])

    fireEvent.click(within(list).getByRole('link', { name: /^Schedules/ }))
    expect(await screen.findByRole('region', { name: 'Add a schedule' })).toBeInTheDocument()
    expect(
      within(screen.getByRole('main')).getByRole('link', { name: 'Templates' }),
    ).toBeInTheDocument()
  })

  it('sends unknown sections back to the list', async () => {
    await open('/templates/missing')

    expect(await screen.findByRole('heading', { level: 1, name: 'Templates' })).toBeInTheDocument()
  })

  describe('tags', () => {
    beforeEach(() => {
      templatesData.tags.list.mockResolvedValue([tag('a', 'hygiene'), tag('b', 'music', 'violet')])
    })

    it('lists the tags', async () => {
      await open('/templates/tags')

      expect(await screen.findByText('hygiene')).toBeInTheDocument()
      expect(screen.getByText('music')).toBeInTheDocument()
    })

    it('adds a tag with a color', async () => {
      templatesData.tags.create.mockResolvedValue(null)
      await open('/templates/tags')
      await screen.findByText('hygiene')

      const form = within(screen.getByRole('region', { name: 'Add a tag' }))
      type('Name', '  Errands ', form)
      fireEvent.click(form.getByRole('radio', { name: 'Green' }))
      click('Add tag')

      await vi.waitFor(() =>
        expect(templatesData.tags.create).toHaveBeenCalledWith({ name: 'Errands', color: 'green' }),
      )
      // Reloads the list after saving
      await vi.waitFor(() => expect(templatesData.tags.list).toHaveBeenCalledTimes(2))
    })

    it('asks for a name', async () => {
      await open('/templates/tags')
      await screen.findByText('hygiene')

      click('Add tag')

      expect(await screen.findByRole('alert')).toHaveTextContent('Enter a name')
      expect(templatesData.tags.create).not.toHaveBeenCalled()
    })

    it('shows a problem reported by the database', async () => {
      templatesData.tags.create.mockRejectedValue(new Error('That name is already in use'))
      await open('/templates/tags')
      await screen.findByText('hygiene')

      type('Name', 'Hygiene')
      click('Add tag')

      expect(await screen.findByRole('alert')).toHaveTextContent('That name is already in use')
    })

    it('renames a tag', async () => {
      templatesData.tags.update.mockResolvedValue(null)
      await open('/templates/tags')
      await screen.findByText('hygiene')

      click('Edit hygiene')
      const row = screen.getAllByRole('listitem')[0]!
      type('Name', 'self care', within(row))
      click('Save')

      await vi.waitFor(() =>
        expect(templatesData.tags.update).toHaveBeenCalledWith('a', {
          name: 'self care',
          color: 'blue',
        }),
      )
    })

    it('asks before deleting', async () => {
      templatesData.tags.remove.mockResolvedValue(null)
      await open('/templates/tags')
      await screen.findByText('hygiene')

      click('Delete hygiene')
      expect(templatesData.tags.remove).not.toHaveBeenCalled()
      click('Cancel')
      expect(screen.queryByRole('button', { name: 'Confirm delete' })).not.toBeInTheDocument()

      click('Delete hygiene')
      click('Confirm delete')
      await vi.waitFor(() => expect(templatesData.tags.remove).toHaveBeenCalledWith('a'))
    })
  })

  it('keeps default types, but lets their description change', async () => {
    templatesData.types.list.mockResolvedValue([defaultType, customType])
    templatesData.types.update.mockResolvedValue(null)
    await open('/templates/types')
    await screen.findByText('Reminders')

    expect(screen.queryByRole('button', { name: 'Delete Tasks' })).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Delete Reminders' })).toBeInTheDocument()

    click('Edit Tasks')
    const row = within(screen.getAllByRole('listitem')[0]!)
    expect(row.getByLabelText('Name')).toBeDisabled()
    type('Description', 'Work to finish', row)
    click('Save')

    await vi.waitFor(() =>
      expect(templatesData.types.update).toHaveBeenCalledWith('t1', {
        description: 'Work to finish',
      }),
    )
  })

  it('lets a type of your own complete by itself, and shows how each completes', async () => {
    templatesData.types.list.mockResolvedValue([
      { ...defaultType, name: 'Appointments', auto_completes: true },
      customType,
    ])
    templatesData.types.update.mockResolvedValue(null)
    templatesData.types.create.mockResolvedValue(null)
    await open('/templates/types')
    await screen.findByText('Reminders')

    const rows = screen.getAllByRole('listitem')
    expect(within(rows[0]!).getByText('Completes by itself')).toBeInTheDocument()
    expect(within(rows[1]!).getByText('You mark it completed')).toBeInTheDocument()

    // A default type keeps how it completes
    click('Edit Appointments')
    expect(
      within(screen.getAllByRole('listitem')[0]!).getByLabelText('Completes by itself'),
    ).toBeDisabled()
    click('Cancel')

    click('Edit Reminders')
    const row = within(screen.getAllByRole('listitem')[1]!)
    fireEvent.click(row.getByLabelText('Completes by itself'))
    click('Save')
    await vi.waitFor(() =>
      expect(templatesData.types.update).toHaveBeenCalledWith(
        't2',
        expect.objectContaining({ name: 'Reminders', autoCompletes: true }),
      ),
    )

    const add = within(screen.getByRole('region', { name: 'Add a type' }))
    type('Name', 'Classes', add)
    fireEvent.click(add.getByLabelText('Completes by itself'))
    fireEvent.click(add.getByRole('button', { name: 'Add type' }))
    await vi.waitFor(() =>
      expect(templatesData.types.create).toHaveBeenCalledWith({
        name: 'Classes',
        description: '',
        autoCompletes: true,
      }),
    )
  })

  it('adds and deletes frequencies', async () => {
    const stamps_ = { created_at: '', updated_at: '', user_id: 'u' }
    templatesData.frequencies.list.mockResolvedValue([
      { id: 'f1', name: 'Occasionally', ...stamps_ },
    ])
    templatesData.frequencies.create.mockResolvedValue(null)
    templatesData.frequencies.remove.mockResolvedValue(null)
    await open('/templates/frequencies')
    await screen.findByText('Occasionally')

    type('Name', ' Rarely ')
    click('Add frequency')
    await vi.waitFor(() => expect(templatesData.frequencies.create).toHaveBeenCalledWith('Rarely'))

    click('Delete Occasionally')
    click('Confirm delete')
    await vi.waitFor(() => expect(templatesData.frequencies.remove).toHaveBeenCalledWith('f1'))
  })

  describe('categories', () => {
    beforeEach(() => {
      templatesData.categories.list.mockResolvedValue([
        tag('a', 'Default', 'light'),
        tag('b', 'Work'),
      ])
    })

    it('keeps the default category from being deleted', async () => {
      await open('/templates/categories')
      await screen.findByText('Work')

      expect(screen.getByRole('img', { name: 'Default for new blocks' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete Default' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Delete Work' })).toBeInTheDocument()

      click('Edit Default')
      expect(screen.getByRole('checkbox', { name: 'Default for new blocks' })).toBeChecked()
      expect(screen.getByRole('checkbox', { name: 'Default for new blocks' })).toBeDisabled()
    })

    it('makes another category the default from its edit form', async () => {
      settingsData.saveSettings.mockResolvedValue(undefined)
      templatesData.categories.update.mockResolvedValue(null)
      await open('/templates/categories')
      await screen.findByText('Work')

      click('Edit Work')
      fireEvent.click(screen.getByRole('checkbox', { name: 'Default for new blocks' }))
      click('Save')

      await vi.waitFor(() =>
        expect(settingsData.saveSettings).toHaveBeenCalledWith({ defaultCategoryId: 'b' }),
      )
      expect(templatesData.categories.update).toHaveBeenCalledWith('b', {
        name: 'Work',
        color: 'blue',
      })
    })

    it('links each category to its blocks', async () => {
      await open('/templates/categories')
      await screen.findByText('Work')

      expect(screen.getByRole('link', { name: 'View blocks in Work' })).toHaveAttribute(
        'href',
        '/blocks?category=b',
      )
    })

    it('offers a light color', async () => {
      await open('/templates/categories')
      await screen.findByText('Work')

      const form = within(screen.getByRole('region', { name: 'Add a category' }))
      expect(form.getByRole('radio', { name: 'Light' })).toBeInTheDocument()
    })
  })

  describe('priorities', () => {
    beforeEach(() => {
      templatesData.priorities.list.mockResolvedValue([
        priority('p1', 'High', 1),
        priority('p2', 'Low', 2),
        priority('p3', 'None', 3, true),
      ])
    })

    it('cannot delete None', async () => {
      await open('/templates/priorities')
      await screen.findByText('Low')

      expect(screen.getByRole('button', { name: 'Delete Low' })).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete None' })).not.toBeInTheDocument()
    })

    it('saves a new order', async () => {
      templatesData.priorities.reorder.mockResolvedValue(undefined)
      await open('/templates/priorities')
      await screen.findByText('Low')

      expect(screen.getByRole('button', { name: 'Move High up' })).toBeDisabled()
      expect(screen.getByRole('button', { name: 'Move None down' })).toBeDisabled()
      click('Move High down')

      await vi.waitFor(() =>
        expect(templatesData.priorities.reorder).toHaveBeenCalledWith(['p2', 'p1', 'p3']),
      )
    })

    it('adds a priority after the others', async () => {
      templatesData.priorities.create.mockResolvedValue(null)
      await open('/templates/priorities')
      await screen.findByText('Low')

      type('Name', 'Urgent')
      click('Add priority')

      await vi.waitFor(() =>
        expect(templatesData.priorities.create).toHaveBeenCalledWith('Urgent', 4),
      )
    })
  })

  describe('metrics', () => {
    beforeEach(() => {
      templatesData.metrics.list.mockResolvedValue([mood, weight, steps])
    })

    it('describes each metric and keeps the default ones', async () => {
      await open('/templates/metrics')
      await screen.findByText('Steps')

      expect(screen.getByText('Rating, out of 5')).toBeInTheDocument()
      expect(screen.getByText('Number, in kg')).toBeInTheDocument()
      expect(screen.queryByRole('button', { name: 'Delete Mood' })).not.toBeInTheDocument()
      expect(screen.getByRole('button', { name: 'Delete Steps' })).toBeInTheDocument()
    })

    it('adds a number metric with an icon', async () => {
      templatesData.metrics.create.mockResolvedValue(null)
      await open('/templates/metrics')
      await screen.findByText('Steps')

      const form = within(screen.getByRole('region', { name: 'Add a metric' }))
      type('Name', 'Walking', form)
      fireEvent.change(form.getByLabelText('Kind'), { target: { value: 'number' } })
      type('Unit', 'km', form)
      fireEvent.click(form.getByRole('button', { name: 'Icon None' }))
      const picker = within(await screen.findByRole('dialog', { name: 'Choose icon' }))
      type('Search icons', 'zzz', picker)
      expect(picker.getByText('No icons match “zzz”.')).toBeInTheDocument()
      // Searches other words too: walking finds the footprints
      type('Search icons', 'walk', picker)
      expect(picker.queryByRole('button', { name: 'Coffee' })).not.toBeInTheDocument()
      fireEvent.click(picker.getByRole('button', { name: 'Footprints' }))
      expect(form.getByRole('button', { name: 'Icon Footprints' })).toBeInTheDocument()
      fireEvent.click(form.getByRole('radio', { name: 'Teal' }))
      click('Add metric')

      await vi.waitFor(() =>
        expect(templatesData.metrics.create).toHaveBeenCalledWith({
          name: 'Walking',
          kind: 'number',
          ratingMax: 5,
          unit: 'km',
          icon: 'footprints',
          color: 'teal',
          options: expect.any(Array),
        }),
      )
    })

    it('rejects a rating out of too many', async () => {
      await open('/templates/metrics')
      await screen.findByText('Steps')

      const form = within(screen.getByRole('region', { name: 'Add a metric' }))
      type('Name', 'Energy', form)
      type('Out of', '20', form)
      click('Add metric')

      expect(await screen.findByRole('alert')).toHaveTextContent('Use 2 to 10')
    })

    it('adds a choice with named, colored options', async () => {
      templatesData.metrics.create.mockResolvedValue(null)
      await open('/templates/metrics')
      await screen.findByText('Steps')

      const form = within(screen.getByRole('region', { name: 'Add a metric' }))
      type('Name', 'Weather', form)
      fireEvent.change(form.getByLabelText('Kind'), { target: { value: 'choice' } })
      // It starts with a few feelings to rename
      type('Option 1 name', 'Sunny', form)
      type('Option 2 name', 'Cloudy', form)
      fireEvent.click(form.getByRole('button', { name: 'Remove Sad' }))
      fireEvent.click(form.getByRole('button', { name: 'Add option' }))
      type('Option 3 name', 'Rainy', form)
      fireEvent.click(form.getByRole('button', { name: 'Rainy color: Red' }))
      fireEvent.click(await screen.findByRole('button', { name: 'Teal' }))
      click('Add metric')

      await vi.waitFor(() =>
        expect(templatesData.metrics.create).toHaveBeenCalledWith(
          expect.objectContaining({
            name: 'Weather',
            kind: 'choice',
            options: [
              { id: 1, label: 'Sunny', color: 'amber' },
              { id: 2, label: 'Cloudy', color: 'green' },
              // Sad was never saved, so it goes, and the new option takes the next id
              { id: 3, label: 'Rainy', color: 'teal' },
            ],
          }),
        ),
      )
    })

    it('asks for distinct option names', async () => {
      await open('/templates/metrics')
      await screen.findByText('Steps')

      const form = within(screen.getByRole('region', { name: 'Add a metric' }))
      type('Name', 'Weather', form)
      fireEvent.change(form.getByLabelText('Kind'), { target: { value: 'choice' } })
      type('Option 2 name', 'happy', form)
      click('Add metric')

      expect(await screen.findByRole('alert')).toHaveTextContent('Give each option its own name')
    })

    it('marks a saved option removed, keeping it for the days that chose it', async () => {
      templatesData.metrics.list.mockResolvedValue([mood, feeling])
      templatesData.metrics.update.mockResolvedValue(null)
      await open('/templates/metrics')
      expect(await screen.findByText('Choice: Happy, Sad')).toBeInTheDocument()

      click('Edit Feeling')
      const row = within(screen.getAllByRole('listitem')[1]!)
      expect(row.queryByDisplayValue('Bored')).not.toBeInTheDocument()
      fireEvent.click(row.getByRole('button', { name: 'Remove Sad' }))
      expect(row.getByText(/Days that chose a removed option keep it/)).toBeInTheDocument()
      fireEvent.click(row.getByRole('button', { name: 'Save' }))

      await vi.waitFor(() =>
        expect(templatesData.metrics.update).toHaveBeenCalledWith(
          'm4',
          expect.objectContaining({
            options: [
              { id: 1, label: 'Happy', color: 'amber' },
              { id: 2, label: 'Sad', color: 'blue', removed: true },
              { id: 3, label: 'Bored', color: 'gray', removed: true },
            ],
          }),
        ),
      )
    })

    it('does not let the kind change', async () => {
      await open('/templates/metrics')
      await screen.findByText('Steps')

      click('Edit Mood')

      expect(within(screen.getAllByRole('listitem')[0]!).getByLabelText('Kind')).toBeDisabled()
    })
  })
})
