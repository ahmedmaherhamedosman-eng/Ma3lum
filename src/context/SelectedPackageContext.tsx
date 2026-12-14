import React, { createContext, useCallback, useContext, useMemo, useState } from 'react'

type SelectedPackageContextValue = {
  selectedPackageId: string | null
  setSelectedPackage: (id: string | null) => void
}

const SelectedPackageContext = createContext<SelectedPackageContextValue | undefined>(undefined)

export function SelectedPackageProvider({ children }:{children:React.ReactNode}){
  const [selectedPackageId, setSelectedPackageId] = useState<string | null>(() => {
    try{
      return typeof window !== 'undefined' ? localStorage.getItem('selectedPackageId') : null
    }catch(e){
      return null
    }
  })

  const setSelectedPackage = useCallback((id: string | null) => {
    setSelectedPackageId(id)
    try{
      if (id) localStorage.setItem('selectedPackageId', id)
      else localStorage.removeItem('selectedPackageId')
    }catch(e){}
  }, [])

  const value = useMemo(
    () => ({ selectedPackageId, setSelectedPackage }),
    [selectedPackageId, setSelectedPackage],
  )

  return (
    <SelectedPackageContext.Provider value={value}>
      {children}
    </SelectedPackageContext.Provider>
  )
}

export function useSelectedPackage(){
  const ctx = useContext(SelectedPackageContext)
  if (!ctx) throw new Error('useSelectedPackage must be used within SelectedPackageProvider')
  return ctx
}
