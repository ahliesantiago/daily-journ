import { useQuery } from '@tanstack/react-query'
import { categories, priorities, tags, types } from '@/data/templates'

/** What a block's type, priority, tags and categories can be */
export function useTemplateLists() {
  const queries = [
    useQuery({ queryKey: ['types'], queryFn: types.list }),
    useQuery({ queryKey: ['priorities'], queryFn: priorities.list }),
    useQuery({ queryKey: ['tags'], queryFn: tags.list }),
    useQuery({ queryKey: ['categories'], queryFn: categories.list }),
  ] as const
  const [typeList, priorityList, tagList, categoryList] = queries

  return {
    error: queries.find((query) => query.isError)?.error,
    ready:
      typeList.data && priorityList.data && tagList.data && categoryList.data
        ? {
            types: typeList.data,
            priorities: priorityList.data,
            tags: tagList.data,
            categories: categoryList.data,
          }
        : undefined,
  }
}

export type TemplateLists = NonNullable<ReturnType<typeof useTemplateLists>['ready']>
