import * as React from 'react'
import { DayPicker } from 'react-day-picker'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { cn } from '@/lib/utils'
import { buttonVariants } from './button'

/** Date picker styled with the admin tokens. Selected range uses the copper accent. */
export function Calendar({ className, classNames, ...props }: React.ComponentProps<typeof DayPicker>) {
  return (
    <DayPicker
      weekStartsOn={1}
      showOutsideDays
      className={cn('p-1 text-sm', className)}
      classNames={{
        root: 'relative',
        months: 'flex flex-col gap-6 sm:flex-row',
        month: 'grid gap-3',
        month_caption: 'flex h-8 items-center justify-center',
        caption_label: 'font-display text-sm font-semibold',
        nav: 'absolute inset-x-0 top-0 flex items-center justify-between',
        button_previous: cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), 'z-10'),
        button_next: cn(buttonVariants({ variant: 'ghost', size: 'icon-sm' }), 'z-10'),
        month_grid: 'border-collapse',
        weekdays: 'flex',
        weekday: 'w-9 text-[11px] font-semibold text-muted-foreground uppercase',
        week: 'mt-1 flex w-full',
        day: 'relative size-9 p-0 text-center text-[13px]',
        day_button: 'size-9 rounded-md font-medium tabular-nums outline-none hover:bg-hover focus-visible:ring-3 focus-visible:ring-ring/30',
        today: 'font-bold text-primary',
        outside: 'text-subtle-foreground opacity-60',
        disabled: 'opacity-35',
        selected: '[&>button]:bg-primary [&>button]:text-primary-foreground [&>button]:hover:bg-primary',
        range_start: 'rounded-l-md bg-primary-soft',
        range_end: 'rounded-r-md bg-primary-soft',
        range_middle: 'bg-primary-soft [&>button]:bg-transparent! [&>button]:text-foreground! [&>button]:rounded-none',
        hidden: 'invisible',
        ...classNames,
      }}
      components={{
        Chevron: ({ orientation }) => (orientation === 'left' ? <ChevronLeft className="size-4" /> : <ChevronRight className="size-4" />),
      }}
      {...props}
    />
  )
}
