import React from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import PackageCard, { Package } from './PackageCard'
import { useSteppedCarousel } from '@/hooks/useSteppedCarousel'

// Packages use the same manual side carousel as courses/books:
// horizontal swipe/scroll/arrows only, never autoplay.
export default function PackagesGrid({ packages }:{packages:Package[]}){
  const { scrollerRef, scrollByCard } = useSteppedCarousel({ cardStep: 344 })

  if (!packages || packages.length === 0) return null
  return (
    <div className="group/packages relative">
      <button type="button" onClick={() => scrollByCard(1)} aria-label="الباقات التالية" className="hidden md:flex absolute -end-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-[#17275B] shadow-md transition-transform hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900 dark:text-white">
        <ChevronLeft className="h-5 w-5" />
      </button>
      <button type="button" onClick={() => scrollByCard(-1)} aria-label="الباقات السابقة" className="hidden md:flex absolute -start-4 top-1/2 z-20 -translate-y-1/2 h-11 w-11 cursor-pointer items-center justify-center rounded-full border border-slate-200 bg-white text-[#17275B] shadow-md transition-transform hover:scale-105 hover:border-[#2455B8]/40 hover:text-[#2455B8] dark:border-slate-700 dark:bg-slate-900 dark:text-white">
        <ChevronRight className="h-5 w-5" />
      </button>
      <div className="pointer-events-none hidden sm:block absolute inset-y-0 start-0 z-10 w-10 bg-gradient-to-l from-transparent to-background/80" />
      <div className="pointer-events-none hidden sm:block absolute inset-y-0 end-0 z-10 w-10 bg-gradient-to-r from-transparent to-background/80" />
      <div ref={scrollerRef} dir="ltr" className="flex items-stretch gap-6 carousel-scroller overflow-x-auto py-4 px-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="الباقات">
        {packages.map((p) => (
          <div key={p.id} dir="rtl" className="flex w-[290px] shrink-0 sm:w-[320px] [&>article]:w-full">
            <PackageCard pkg={p} />
          </div>
        ))}
      </div>
    </div>
  )
}
