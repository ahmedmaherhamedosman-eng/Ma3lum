import React from 'react'
import PackageCard, { Package } from './PackageCard'

export default function PackagesGrid({ packages }:{packages:Package[]}){
  if (!packages || packages.length === 0) return null
  return (
    <div className="flex snap-x snap-mandatory gap-6 overflow-x-auto pb-4 [scrollbar-width:thin]" aria-label="الباقات، مرر يدويًا لعرض المزيد">
      {packages.map((p) => (
        <div key={p.id} className="h-full w-[min(92vw,760px)] shrink-0 snap-start">
          <PackageCard pkg={p} />
        </div>
      ))}
    </div>
  )
}
