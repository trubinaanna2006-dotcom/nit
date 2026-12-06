import { describe, expect, it } from 'vitest'
import { compareDensities, format, sampleDensities } from '../../src/density.js'

describe('Плотность на 10 см', () => {
  it.each([
    [{ stitches: '21', width: '7', rows: '28', height: '8' }, [30, 35]],
    [{ stitches: '32', width: '10', rows: '24', height: '8' }, [32, 30]],
    [{ stitches: '17', width: ' 12,5 ', rows: '9', height: '7.5' }, [13.6, 12]],
    [{ stitches: '2', width: ',5', rows: '3', height: '.5' }, [40, 60]],
    [{}, [null, null]],
    [{ stitches: '', width: '7', rows: '28', height: '8' }, [null, 35]],
  ])('пересчитывает образец %j', (sample, expected) => {
    const result = sampleDensities(sample)
    expected.forEach((value, index) => {
      if (value === null) expect(result[index]).toBeNull()
      else expect(result[index]).toBeCloseTo(value, 10)
    })
  })

  it.each(['0', '-1', 'Infinity', '1e2', '8,5.1', 'abc'])('отклоняет размер %s', width => {
    expect(sampleDensities({ stitches: '21', width })).toEqual([null, null])
  })

  it.each(['0', '-1', '1,5', '2.5', '9007199254740992'])('отклоняет количество %s', stitches => {
    expect(sampleDensities({ stitches, width: '7' })).toEqual([null, null])
  })

  it('не показывает плотность, если пересчёт дал бесконечность', () => {
    const width = '0.' + '0'.repeat(309) + '1'
    expect(sampleDensities({ stitches: '1', width })).toEqual([null, null])
  })

  it('округляет отображение до одного знака и сравнивает по нему', () => {
    expect(format.format(30.04)).toBe('30,0')
    expect(format.format(30.05)).toBe('30,1')
    expect(compareDensities([30, 35], [30.04, 35.01]).bothMatch).toBe(true)
    expect(compareDensities([30, 35], [30.05, 35])).toMatchObject({
      widthDiffers: true, heightMatches: true, bothMatch: false,
    })
  })

  it('различает направления расхождения по ширине и высоте', () => {
    expect(compareDensities([30, 35], [32, 30])).toMatchObject({
      widthDiffers: true, heightDiffers: true, denser: true, moreRows: false,
    })
  })

  it.each([
    [[30, null], [32, 30], [true, false], true, false],
    [[null, 35], [32, 30], [false, true], false, true],
    [[null, null], [32, 30], [false, false], false, false],
  ])('сравнивает доступные пары независимо (%j и %j)', (author, mine, comparable, widthDiffers, heightDiffers) => {
    expect(compareDensities(author, mine)).toMatchObject({ comparable, widthDiffers, heightDiffers })
  })
})
