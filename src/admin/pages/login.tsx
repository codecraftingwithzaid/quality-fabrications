import * as React from 'react'
import { Link, Navigate, useLocation, useNavigate } from 'react-router'
import { useForm } from 'react-hook-form'
import { zodResolver } from '@hookform/resolvers/zod'
import { z } from 'zod'
import { ArrowLeft, Eye, EyeOff, Info, KeyRound } from 'lucide-react'
import { Logo } from '@/components/brand/logo'
import { Img } from '@/components/media/img'
import { Button } from '@/components/ui/button'
import { Field } from '@/components/ui/field'
import { Input, InputGroup } from '@/components/ui/input'
import { Checkbox } from '@/components/ui/controls'
import { useBusiness } from '@/store/business-store'
import { useUi } from '@/store/ui-store'

const schema = z.object({
  email: z.string().trim().min(1, 'Enter your work email').pipe(z.email('Enter a valid email address')),
  password: z.string().min(4, 'Password must be at least 4 characters'),
})
type Values = z.infer<typeof schema>

export default function LoginPage() {
  const session = useUi((s) => s.session)
  const signIn = useUi((s) => s.signIn)
  const team = useBusiness((s) => s.team)
  const navigate = useNavigate()
  const location = useLocation()
  const from = (location.state as { from?: string } | null)?.from ?? '/admin'
  const [show, setShow] = React.useState(false)
  const [busy, setBusy] = React.useState(false)
  const {
    register,
    handleSubmit,
    setValue,
    setError,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(schema), defaultValues: { email: '', password: '' } })

  React.useEffect(() => {
    document.title = 'Sign in · Quality Fabrications Admin'
    document.documentElement.classList.remove('dark')
  }, [])

  if (session) return <Navigate to={from} replace />

  const onSubmit = async (v: Values) => {
    const member = team.find((m) => m.email.toLowerCase() === v.email.toLowerCase())
    if (!member) {
      setError('email', { message: 'No team member uses this email. Try the demo account below.' })
      return
    }
    if (member.status !== 'active') {
      setError('email', { message: 'This account has not accepted its invitation yet.' })
      return
    }
    setBusy(true)
    await new Promise((r) => setTimeout(r, 600))
    signIn(member.id)
    navigate(from, { replace: true })
  }

  return (
    <div className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
      <aside className="relative hidden overflow-hidden bg-ink text-paper lg:block">
        <Img src="factory-crane-bay" alt="" priority sizes="50vw" wrapperClassName="absolute inset-0 opacity-60" />
        <div aria-hidden className="absolute inset-0 bg-gradient-to-t from-ink via-ink/60 to-ink/30" />
        <div className="relative flex h-full flex-col justify-between p-12 xl:p-16">
          <Logo tone="light" />
          <div>
            <p className="eyebrow text-copper-400">Business console</p>
            <p className="mt-5 max-w-md font-display text-[44px] leading-[1.02] font-medium tracking-[-0.03em]">Enquiries, quotations, invoices and projects in one place.</p>
            <p className="mt-6 max-w-md text-[15px] leading-relaxed text-steel-300">Built for the team at Quality Fabrications, Indore.</p>
          </div>
        </div>
      </aside>

      <main className="flex flex-col px-5 py-8 sm:px-10">
        <div className="flex items-center justify-between">
          <span className="lg:hidden">
            <Logo />
          </span>
          <Link to="/" className="ml-auto inline-flex items-center gap-1.5 text-[13px] font-semibold text-muted-foreground hover:text-foreground">
            <ArrowLeft className="size-4" /> Back to website
          </Link>
        </div>
        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center py-12">
          <h1 className="font-display text-[30px] leading-tight font-semibold tracking-tight">Sign in</h1>
          <p className="mt-2 text-sm text-muted-foreground">Use your work email to access the admin panel.</p>

          <form onSubmit={handleSubmit(onSubmit)} noValidate className="mt-8 grid gap-5">
            <Field label="Work email" error={errors.email?.message} required>
              <Input type="email" autoComplete="username" placeholder="name@qualityfabrications.in" {...register('email')} />
            </Field>
            <Field label="Password" error={errors.password?.message} required>
              <InputGroup
                suffix={
                  <button type="button" onClick={() => setShow((v) => !v)} className="grid size-7 place-items-center rounded text-muted-foreground hover:text-foreground" aria-label={show ? 'Hide password' : 'Show password'}>
                    {show ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
                  </button>
                }
              >
                <Input type={show ? 'text' : 'password'} autoComplete="current-password" placeholder="••••••••" {...register('password')} />
              </InputGroup>
            </Field>
            <label className="flex items-center gap-2.5 text-[13px] font-medium text-muted-foreground">
              <Checkbox defaultChecked /> Keep me signed in on this device
            </label>
            <Button type="submit" size="lg" loading={busy} className="w-full">
              Sign in
            </Button>
          </form>

          <div className="mt-8 rounded-lg border border-border bg-card p-4">
            <p className="flex items-center gap-2 text-[13px] font-semibold">
              <Info className="size-4 text-primary" /> Prototype sign-in
            </p>
            <p className="mt-1.5 text-[13px] leading-relaxed text-muted-foreground">Authentication is simulated in the browser; no server account is checked. Use the demo owner account to explore.</p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3 w-full"
              onClick={() => {
                setValue('email', 'rohit@qualityfabrications.in', { shouldValidate: true })
                setValue('password', 'demo-access', { shouldValidate: true })
              }}
            >
              <KeyRound /> Fill demo credentials
            </Button>
          </div>
        </div>
        <p className="text-center text-xs text-subtle-foreground">© {new Date().getFullYear()} Quality Fabrications</p>
      </main>
    </div>
  )
}
