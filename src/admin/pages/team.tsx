import * as React from 'react'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { toast } from 'sonner'
import { Lock, MoreHorizontal, RotateCcw, UserPlus } from 'lucide-react'
import { MODULE_KEYS, PERMISSIONS, ROLES, type Role, type TeamMember } from '@/data/types'
import { StatusBadge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, NativeSelect } from '@/components/ui/input'
import { Checkbox, Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/controls'
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/menu'
import { Avatar, Card, CardHeader, Table, TBody, TD, TH, THead, TR } from '@/components/ui/surface'
import { relativeTime } from '@/lib/dates'
import { useAdminTitle } from '@/lib/seo'
import { memberStatusMeta, moduleLabels, roleMeta } from '@/lib/status'
import { cn } from '@/lib/utils'
import { useBusiness } from '@/store/business-store'
import { DemoNote, PageHeader } from '../components/bits'
import { DataTable, type Column } from '../components/data-table'
import { useCurrentUser } from '../lib/session'

const inviteSchema = z.object({
  name: z.string().trim().min(2, 'Enter their name'),
  email: z.string().trim().pipe(z.email('Enter a valid email')),
  phone: z.string().trim().optional(),
  title: z.string().trim().min(2, 'Enter a job title'),
  role: z.enum(ROLES),
})
type Invite = z.infer<typeof inviteSchema>

export default function TeamPage() {
  useAdminTitle('Team & Permissions')
  const team = useBusiness((s) => s.team)
  const permissions = useBusiness((s) => s.permissions)
  const invite = useBusiness((s) => s.inviteMember)
  const updateMember = useBusiness((s) => s.updateMember)
  const removeMember = useBusiness((s) => s.removeMember)
  const toggle = useBusiness((s) => s.togglePermission)
  const resetPermissions = useBusiness((s) => s.resetPermissions)
  const me = useCurrentUser()
  const [inviteOpen, setInviteOpen] = React.useState(false)
  const [removeId, setRemoveId] = React.useState<string | null>(null)
  const [role, setRole] = React.useState<Role>('sales')
  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Invite>({ resolver: zodResolver(inviteSchema), defaultValues: { role: 'sales' } })

  const columns: Column<TeamMember>[] = [
    { id: 'name', header: 'Member', sort: (m) => m.name, cell: (m) => <div className="flex items-center gap-3"><Avatar name={m.name} /><div className="min-w-0 leading-tight"><p className="truncate font-semibold">{m.name}{m.id === me.id && <span className="ml-1.5 text-xs font-normal text-muted-foreground">(you)</span>}</p><p className="mt-0.5 truncate text-xs text-muted-foreground">{m.title} · {m.email}</p></div></div> },
    {
      id: 'role',
      header: 'Role',
      sort: (m) => m.role,
      cell: (m) =>
        m.role === 'owner' ? (
          <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold">
            <Lock className="size-3.5 text-muted-foreground" /> Owner
          </span>
        ) : (
          <NativeSelect
            aria-label={`Role for ${m.name}`}
            value={m.role}
            onChange={(e) => {
              updateMember(m.id, { role: e.target.value as Role })
              toast.success(`${m.name} is now ${roleMeta[e.target.value as Role].label}`)
            }}
            className="h-8 w-40 text-[13px]"
          >
            {ROLES.filter((r) => r !== 'owner').map((r) => (
              <option key={r} value={r}>
                {roleMeta[r].label}
              </option>
            ))}
          </NativeSelect>
        ),
    },
    { id: 'status', header: 'Status', sort: (m) => m.status, cell: (m) => <StatusBadge meta={memberStatusMeta[m.status]} size="sm" /> },
    { id: 'active', header: 'Last active', hideBelow: 'lg', sort: (m) => m.lastActive ?? '', cell: (m) => <span className="text-[13px] text-muted-foreground">{m.lastActive ? relativeTime(m.lastActive) : 'Never'}</span> },
    {
      id: 'actions',
      header: <span className="sr-only">Actions</span>,
      align: 'right',
      cell: (m) =>
        m.role === 'owner' ? null : (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="icon-sm" aria-label={`Actions for ${m.name}`}>
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              {m.status === 'invited' && <DropdownMenuItem onSelect={() => toast.success(`Invitation re-sent to ${m.email}`, { description: 'Email delivery is not connected in this prototype.' })}>Resend invitation</DropdownMenuItem>}
              {m.status === 'active' && <DropdownMenuItem onSelect={() => { updateMember(m.id, { status: 'suspended' }); toast.success(`${m.name} suspended`) }}>Suspend access</DropdownMenuItem>}
              {m.status === 'suspended' && <DropdownMenuItem onSelect={() => { updateMember(m.id, { status: 'active' }); toast.success(`${m.name} reactivated`) }}>Reactivate</DropdownMenuItem>}
              <DropdownMenuItem tone="danger" onSelect={() => setRemoveId(m.id)}>
                Remove from team
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        ),
    },
  ]

  return (
    <>
      <PageHeader
        title="Team & Permissions"
        description="Who can sign in, and what each role can see and change."
        actions={
          <Button onClick={() => setInviteOpen(true)}>
            <UserPlus /> Invite member
          </Button>
        }
      />
      <Tabs defaultValue="members">
        <TabsList className="mb-4">
          <TabsTrigger value="members">Members ({team.length})</TabsTrigger>
          <TabsTrigger value="roles">Roles & permissions</TabsTrigger>
        </TabsList>
        <TabsContent value="members">
          <Card>
            <DataTable caption="Team members" rows={team} columns={columns} rowKey={(m) => m.id} initialSort={{ id: 'name', dir: 'asc' }}
              mobileCard={(m) => (
                <div className="flex items-center gap-3">
                  <Avatar name={m.name} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[14px] font-semibold">{m.name}</p>
                    <p className="truncate text-xs text-muted-foreground">{roleMeta[m.role].label} · {m.title}</p>
                  </div>
                  <StatusBadge meta={memberStatusMeta[m.status]} size="sm" />
                </div>
              )}
            />
          </Card>
        </TabsContent>
        <TabsContent value="roles" className="grid gap-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Card className="lg:col-span-4">
              <CardHeader title="Roles" description="Select a role to edit its permissions." />
              <ul className="grid gap-1 px-3 pb-3">
                {ROLES.map((r) => (
                  <li key={r}>
                    <button type="button" onClick={() => setRole(r)} aria-pressed={role === r} className={cn('w-full rounded-md px-3 py-2.5 text-left transition-colors', role === r ? 'bg-selected' : 'hover:bg-hover')}>
                      <span className="flex items-center justify-between gap-2">
                        <span className="text-[13.5px] font-semibold">{roleMeta[r].label}</span>
                        <span className="text-xs text-muted-foreground tabular-nums">{team.filter((m) => m.role === r).length} people</span>
                      </span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{roleMeta[r].description}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </Card>
            <Card className="lg:col-span-8">
              <CardHeader
                title={`${roleMeta[role].label} permissions`}
                description={role === 'owner' ? 'The owner always has full access.' : 'Write permissions automatically include view access.'}
                action={
                  <Button variant="ghost" size="sm" onClick={() => { resetPermissions(); toast.success('Permissions reset to defaults') }}>
                    <RotateCcw /> Reset defaults
                  </Button>
                }
              />
              <Table>
                <caption className="sr-only">{roleMeta[role].label} permission matrix</caption>
                <THead>
                  <tr>
                    <TH>Module</TH>
                    {PERMISSIONS.map((p) => (
                      <TH key={p} className="text-center capitalize">
                        {p}
                      </TH>
                    ))}
                  </tr>
                </THead>
                <TBody>
                  {MODULE_KEYS.map((m) => (
                    <TR key={m}>
                      <TD className="font-medium">{moduleLabels[m]}</TD>
                      {PERMISSIONS.map((p) => (
                        <TD key={p} className="text-center">
                          <Checkbox checked={permissions[role][m].includes(p)} disabled={role === 'owner'} onCheckedChange={() => toggle(role, m, p)} aria-label={`${roleMeta[role].label}: ${p} ${moduleLabels[m]}`} className="mx-auto" />
                        </TD>
                      ))}
                    </TR>
                  ))}
                </TBody>
              </Table>
            </Card>
          </div>
          <DemoNote>Permissions are stored for the prototype and shown here for review. Enforcing them requires the production authentication and API layer.</DemoNote>
        </TabsContent>
      </Tabs>

      <Dialog open={inviteOpen} onOpenChange={setInviteOpen}>
        <DialogContent size="md">
          <form
            noValidate
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={handleSubmit((v) => {
              if (team.some((m) => m.email.toLowerCase() === v.email.toLowerCase())) return toast.error('Someone with this email is already on the team')
              invite({ ...v, phone: v.phone ?? '' }, me.id)
              toast.success(`Invitation created for ${v.name}`, { description: 'Email delivery is not connected in this prototype.' })
              reset({ role: 'sales' })
              setInviteOpen(false)
            })}
          >
            <DialogHeader>
              <DialogTitle>Invite a team member</DialogTitle>
              <DialogDescription>They’ll appear as “Invite pending” until they sign in.</DialogDescription>
            </DialogHeader>
            <DialogBody className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" required error={errors.name?.message}>
                <Input {...register('name')} />
              </Field>
              <Field label="Job title" required error={errors.title?.message}>
                <Input {...register('title')} placeholder="e.g. Site Engineer" />
              </Field>
              <Field label="Work email" required error={errors.email?.message}>
                <Input type="email" {...register('email')} />
              </Field>
              <Field label="Phone" optional>
                <Input type="tel" {...register('phone')} />
              </Field>
              <Field label="Role" required hint="You can change permissions per role later." className="sm:col-span-2">
                <NativeSelect {...register('role')}>
                  {ROLES.filter((r) => r !== 'owner').map((r) => (
                    <option key={r} value={r}>
                      {roleMeta[r].label} — {roleMeta[r].description}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setInviteOpen(false)}>
                Cancel
              </Button>
              <Button type="submit">Send invitation</Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
      <ConfirmDialog
        open={!!removeId}
        onOpenChange={(o) => !o && setRemoveId(null)}
        title="Remove this member?"
        description="They will lose access immediately. Records they created are kept."
        confirmLabel="Remove"
        onConfirm={() => {
          if (removeId) removeMember(removeId)
          setRemoveId(null)
          toast.success('Member removed')
        }}
      />
    </>
  )
}
