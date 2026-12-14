import React from 'react'
import PackageCard, { Package } from './PackageCard'

// Same grid as the course cards (homepage / courses page).
export default function PackagesGrid({ packages }:{packages:Package[]}){
  if (!packages || packages.length === 0) return null
  return (
    <div className="grid auto-rows-fr gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4" aria-label="الباقات">
      {packages.map((p) => (
        <div key={p.id} className="h-full">
          <PackageCard pkg={p} />
        </div>
      ))}
    </div>
  )
}
