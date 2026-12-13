import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'

const css = readFileSync(new URL('../app/globals.css', import.meta.url), 'utf8')

function ruleBody(selector: string): string {
  const escaped = selector.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const match = css.match(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`))
  assert.ok(match, `expected a rule for ${selector}`)
  return match[1]
}

function customProperty(body: string, name: string): string {
  const match = body.match(new RegExp(`${name}:\\s*([^;]+);`))
  assert.ok(match, `expected ${name} to be declared`)
  return match[1].trim()
}

/** Every glass surface pairs a fill with a tapered rim, in both themes. */
const SURFACES = [
  { selector: '.panel', darkSelector: '.dark .panel', fill: '--panel-fill', rim: '--panel-rim' },
  { selector: '.liquid-nav', darkSelector: '.dark .liquid-nav', fill: '--nav-fill', rim: '--nav-rim' },
  { selector: '.settings-sheet', darkSelector: '.dark .settings-sheet', fill: '--sheet-fill', rim: '--sheet-rim' },
  { selector: '.settings-group', darkSelector: '.dark .settings-group', fill: '--group-fill', rim: '--group-rim' },
  { selector: '.settings-field', darkSelector: '.dark .settings-field', fill: '--field-fill', rim: '--field-rim' },
]

test('glass surfaces paint a gradient fill plus a taper-ready rim', () => {
  for (const { selector, darkSelector, fill, rim } of SURFACES) {
    const body = ruleBody(selector)

    // Flat colours are only valid in the final background layer, so both
    // layers must be images or the whole shorthand silently becomes `none`.
    assert.match(customProperty(body, fill), /linear-gradient\(/, `${selector} ${fill} must be a gradient`)
    assert.match(customProperty(body, rim), /linear-gradient\(/, `${selector} ${rim} must be a gradient`)

    assert.match(
      body,
      new RegExp(`background:\\s*var\\(${fill}\\) padding-box,\\s*var\\(${rim}\\) border-box;`),
      `${selector} must clip the fill to the padding box and the rim to the border box`
    )

    const darkBody = ruleBody(darkSelector)
    assert.match(customProperty(darkBody, fill), /linear-gradient\(/, `${darkSelector} ${fill} must be a gradient`)
    assert.match(customProperty(darkBody, rim), /linear-gradient\(/, `${darkSelector} ${rim} must be a gradient`)
  }
})

test('the tapered rim stays a hairline instead of a heavy outline', () => {
  for (const { selector } of SURFACES) {
    const body = ruleBody(selector)
    assert.match(body, /border:\s*1px solid rgba\(/, `${selector} should keep a 1px border`)
  }

  const highlight = ruleBody('.liquid-highlight')
  assert.match(highlight, /inset 0 0 0 1px/, 'the highlight should carry a soft inset rim')
})
