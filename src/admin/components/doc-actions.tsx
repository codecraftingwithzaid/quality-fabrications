import * as React from 'react'
import { useBlocker } from 'react-router'
import { Mail, Send } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ConfirmDialog, Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Field } from '@/components/ui/field'
import { Input, Textarea } from '@/components/ui/input'
import { DemoNote } from './bits'

/** Blocks in-app navigation and tab close while there are unsaved edits. */
export function useUnsavedGuard(dirty: boolean) {
  const dirtyRef = React.useRef(dirty)
  dirtyRef.current = dirty
  const blocker = useBlocker(({ currentLocation, nextLocation }) => dirtyRef.current && currentLocation.pathname !== nextLocation.pathname)
  React.useEffect(() => {
    const onUnload = (e: BeforeUnloadEvent) => {
      if (dirtyRef.current) e.preventDefault()
    }
    window.addEventListener('beforeunload', onUnload)
    return () => window.removeEventListener('beforeunload', onUnload)
  }, [])
  const dialog = (
    <ConfirmDialog
      open={blocker.state === 'blocked'}
      onOpenChange={(o) => !o && blocker.state === 'blocked' && blocker.reset()}
      title="Discard unsaved changes?"
      description="You have edits that haven't been saved. Leaving now will discard them."
      confirmLabel="Discard changes"
      onConfirm={() => blocker.state === 'blocked' && blocker.proceed()}
    />
  )
  /** Call before a programmatic navigation that follows a successful save. */
  const release = () => {
    dirtyRef.current = false
  }
  return { dialog, release }
}

export function SendDocumentDialog({ open, onOpenChange, kind, number, defaultTo, subject, onConfirm }: { open: boolean; onOpenChange: (o: boolean) => void; kind: 'quotation' | 'invoice'; number: string; defaultTo: string; subject: string; onConfirm: () => void }) {
  const [to, setTo] = React.useState(defaultTo)
  const [cc, setCc] = React.useState('')
  const [title, setTitle] = React.useState(subject)
  const [body, setBody] = React.useState('')
  React.useEffect(() => {
    if (!open) return
    setTo(defaultTo)
    setTitle(subject)
    setBody(
      kind === 'quotation'
        ? `Dear Sir/Madam,\n\nPlease find attached our quotation ${number} for your requirement. The offer includes scope, specifications, commercial terms and validity.\n\nWe would be glad to discuss any clarification or arrange a visit to our works.\n\nRegards,\nQuality Fabrications, Indore`
        : `Dear Sir/Madam,\n\nPlease find attached invoice ${number}. Bank details for payment are printed on the invoice.\n\nKindly share the remittance details once the payment is made.\n\nRegards,\nAccounts — Quality Fabrications`,
    )
  }, [open, defaultTo, subject, number, kind])
  const mailto = `mailto:${encodeURIComponent(to)}?${cc ? `cc=${encodeURIComponent(cc)}&` : ''}subject=${encodeURIComponent(title)}&body=${encodeURIComponent(body)}`

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="lg">
        <DialogHeader>
          <DialogTitle>Send {kind}</DialogTitle>
          <DialogDescription>Review the message, then mark the {kind} as sent.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="To" required>
              <Input type="email" value={to} onChange={(e) => setTo(e.target.value)} />
            </Field>
            <Field label="CC" optional>
              <Input type="email" value={cc} onChange={(e) => setCc(e.target.value)} placeholder="accounts@client.com" />
            </Field>
          </div>
          <Field label="Subject">
            <Input value={title} onChange={(e) => setTitle(e.target.value)} />
          </Field>
          <Field label="Message">
            <Textarea rows={8} value={body} onChange={(e) => setBody(e.target.value)} className="text-[13px]" />
          </Field>
          <DemoNote>Email delivery is not connected in this prototype. “Open in email app” prepares the message in your own mail client; download the PDF and attach it there.</DemoNote>
        </DialogBody>
        <DialogFooter>
          <Button asChild variant="outline">
            <a href={mailto}>
              <Mail /> Open in email app
            </a>
          </Button>
          <Button
            disabled={!to}
            onClick={() => {
              onConfirm()
              onOpenChange(false)
            }}
          >
            <Send /> Mark as sent
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
