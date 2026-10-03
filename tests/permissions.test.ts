// The Settings page's roles table (src/lib/permissions.ts) must match what the
// migrations enforce. This re-reads the SQL: the latest migration that defines
// each function (or policy) is the current one.
import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { allows, PERMISSIONS, policyDifferences, ROLES } from '../src/lib/permissions.ts'

const MIGRATIONS = path.resolve(import.meta.dirname, '../../smartevac-mobile/supabase/migrations')
const files = fs
  .readdirSync(MIGRATIONS)
  .filter((f) => f.endsWith('.sql'))
  .sort()
const sql = new Map(files.map((f) => [f, fs.readFileSync(path.join(MIGRATIONS, f), 'utf8')]))

/** The body of the latest definition of a function: from its CREATE to the closing $function$. */
function latestFunction(name: string): { file: string; body: string } {
  const create = new RegExp(`create\\s+(?:or\\s+replace\\s+)?function\\s+(?:public\\.)?${name}\\s*\\(`, 'i')
  for (const file of [...files].reverse()) {
    const text = sql.get(file)!
    const m = create.exec(text)
    if (!m) continue
    const rest = text.slice(m.index)
    const end = rest.search(/\$function\$\s*;|\$\$\s*;/)
    return { file, body: end === -1 ? rest : rest.slice(0, end) }
  }
  throw new Error(`No definition of ${name} in the migrations`)
}

/** The latest create/alter of a policy, through the end of its statement. */
function latestPolicy(name: string): { file: string; text: string } {
  const re = new RegExp(`(?:create|alter)\\s+policy\\s+"${name}"[^;]*;`, 'i')
  for (const file of [...files].reverse()) {
    const m = re.exec(sql.get(file)!)
    if (m) return { file, text: m[0] }
  }
  throw new Error(`No policy "${name}" in the migrations`)
}

describe('roles and permissions table', () => {
  it('lists exactly the roles admin_profiles allows', () => {
    const constraint = [...files]
      .reverse()
      .map((f) => /admin_profiles_role_check\s+check\s*\(\(role\s*=\s*any\s*\(array\[([^\]]+)\]/i.exec(sql.get(f)!))
      .find(Boolean)
    expect(constraint).toBeTruthy()
    const roles = [...constraint![1].matchAll(/'([a-z_]+)'::text/g)].map((m) => m[1])
    expect([...roles].sort()).toEqual([...ROLES].sort())
  })

  it.each(PERMISSIONS.filter((r) => r.kind === 'function').map((r) => [r.enforcedBy, r] as const))(
    '%s: who may call it matches the current function body',
    (_, row) => {
      const { file, body } = latestFunction(row.enforcedBy)
      expect(file).toBe(row.migration)
      // Every function requires an admin profile...
      expect(body).toMatch(/raise exception 'Not an admin'/)
      // ...and the commander-only ones check the role as well.
      const commanderCheck = /is distinct from 'commander'/.test(body)
      expect(commanderCheck ? 'commander' : 'admin').toBe(row.who)
    },
  )

  it.each(PERMISSIONS.filter((r) => r.kind === 'policy').map((r) => [r.enforcedBy, r] as const))(
    'policy "%s" is admin-only (is_admin) in its latest migration',
    (_, row) => {
      const { file, text } = latestPolicy(row.enforcedBy)
      expect(file).toBe(row.migration)
      expect(text).toMatch(/is_admin\(\)/)
      expect(row.who).toBe('admin')
    },
  )

  it('works out each role’s access from the table', () => {
    const roads = PERMISSIONS.find((r) => r.enforcedBy === 'set_segment_status')!
    const disaster = PERMISSIONS.find((r) => r.enforcedBy === 'set_active_disaster')!
    expect(allows(disaster, 'commander')).toBe(true)
    expect(allows(disaster, 'operator')).toBe(false)
    expect(allows(roads, 'field_responder')).toBe(true)
    expect(allows(roads, null)).toBe(false)
    expect(allows(roads, 'resident')).toBe(false)
  })

  it('reports where today differs from the intended policy: blocking roads is not commander-only', () => {
    expect(policyDifferences().map((r) => r.enforcedBy)).toEqual(['set_segment_status'])
  })
})
