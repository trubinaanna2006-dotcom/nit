import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    include: ['tests/unit/**/*.test.js'],
    coverage: {
      provider: 'v8',
      include: ['src/density.js', 'src/fiberCare.js', 'src/rowCounter.js'],
      reporter: ['text', 'html'],
    },
  },
})
