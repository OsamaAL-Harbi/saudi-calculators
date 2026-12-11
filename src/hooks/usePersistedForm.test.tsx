import { act, renderHook } from '@testing-library/react'
import { pickEnum, usePersistedForm } from './usePersistedForm'

describe('usePersistedForm', () => {
  it('remembers values and ignores junk from storage', () => {
    localStorage.setItem('saudi-calc:t', JSON.stringify({ a: 'kept', b: 42, extra: 'x' }))
    const { result } = renderHook(() => usePersistedForm('t', { a: '1', b: '2' }))
    expect(result.current[0]).toEqual({ a: 'kept', b: '2' })
    act(() => result.current[1]('b', '9'))
    expect(JSON.parse(localStorage.getItem('saudi-calc:t') ?? '{}')).toEqual({ a: 'kept', b: '9' })
  })

  it('survives corrupt storage', () => {
    localStorage.setItem('saudi-calc:t', '{not json')
    const { result } = renderHook(() => usePersistedForm('t', { a: '1' }))
    expect(result.current[0]).toEqual({ a: '1' })
  })
})

describe('pickEnum', () => {
  it('falls back on unknown values', () => {
    expect(pickEnum('x', ['a', 'b'] as const, 'a')).toBe('a')
    expect(pickEnum('b', ['a', 'b'] as const, 'a')).toBe('b')
  })
})
