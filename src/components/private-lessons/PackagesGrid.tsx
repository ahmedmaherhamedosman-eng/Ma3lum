import React from 'react'
import PackageCard, { Package } from './PackageCard'

export default function PackagesGrid({ packages }:{packages:Package[]}){
  if (!packages || packages.length === 0) return null

  return (
    <div className="grid auto-rows-fr grid-cols-1 items-stretch gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 xl:gap-7">
      {packages.map((p) => (
        <div key={p.id} className="h-full min-w-0">
          <PackageCard pkg={p} />
        </div>
      ))}
    </div>
  )
}
