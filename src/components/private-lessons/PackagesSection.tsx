import React, { useEffect, useState, useCallback } from 'react'
import { supabase } from '@/integrations/supabase/client'
import PackagesGrid from './PackagesGrid'
import type { Package as PackageType } from './PackageCard'
import { Skeleton } from '@/components/ui/skeleton'

export default function PackagesSection(){
  const [packages, setPackages] = useState<PackageType[] | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const fetchPackages = useCallback(async ()=>{
    setLoading(true)
    setError(null)
    try{
      const { data, error } = await supabase
        .from('private_lesson_packages')
        .select('id,name,badge,short_description,price,old_price,discount_percent,sessions_count,duration_minutes,feature_list,color_key,image_url,is_active,sort_order,direct_booking')
        .eq('is_active', true)
        .order('sort_order', { ascending: true })

      if (error) throw error
      setPackages(Array.isArray(data) ? data.map((d:any)=>({
        id: d.id,
        name: d.name,
        badge: d.badge ?? null,
        short_description: d.short_description ?? null,
        price: d.price ?? 0,
        old_price: d.old_price ?? null,
        discount_percent: d.discount_percent ?? null,
        sessions_count: d.sessions_count ?? null,
        duration_minutes: d.duration_minutes ?? null,
        features: d.feature_list ?? d.features ?? null,
        color: d.color_key ?? d.color ?? null,
        image_url: d.image_url ?? null,
        direct_booking: d.direct_booking ?? false,
      })) : [])
    }catch(e:any){
      console.error('Failed to load packages', e)
      setError(e.message || 'حدث خطأ أثناء جلب الباقات')
      setPackages([])
    }finally{
      setLoading(false)
    }
  },[])

  useEffect(()=>{
    fetchPackages()

    const channel = supabase
      .channel('private_lesson_packages_changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'private_lesson_packages' }, () => {
        fetchPackages()
      })
      .subscribe()

    return ()=>{
      void supabase.removeChannel(channel)
    }
  },[fetchPackages])


  // Render nothing until packages actually exist: no title/skeleton flash
  // on the homepage when the section turns out to be empty.
  if (!packages || packages.length === 0) return null;

  return (
    <section className="py-12 lg:py-16">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mb-8 text-center">
          <h2 className="text-2xl font-extrabold">اختر باقتك وابدأ رحلتك التعليمية</h2>
          <p className="mt-2 text-sm text-gray-600">اختر الباقة الأنسب لك من الباقات المتوفرة.</p>
        </div>

        {loading && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {Array.from({length:4}).map((_,i)=>(
              <div key={i} className="rounded-xl p-6 bg-white dark:bg-gray-800">
                <Skeleton className="h-6 w-3/4 mb-3" />
                <Skeleton className="h-4 w-full mb-2" />
                <Skeleton className="h-32 w-full mb-4" />
                <Skeleton className="h-10 w-32 mt-auto" />
              </div>
            ))}
          </div>
        )}

        {!loading && error && (
          <div className="rounded-lg border border-border bg-card p-6 text-center">
            <p className="text-red-600 font-medium mb-4">{error}</p>
            <button onClick={fetchPackages} className="px-4 py-2 rounded-md bg-primary text-white">إعادة المحاولة</button>
          </div>
        )}

        {/* Empty packages: section hidden below via early return */}

        {!loading && !error && packages && packages.length > 0 && (
          <>
            <PackagesGrid packages={packages} />

            <div className="relative mt-10 overflow-hidden rounded-[2rem] shadow-[0_24px_60px_-18px_rgba(16,47,120,0.55)] ring-1 ring-white/20" style={{ background: 'linear-gradient(120deg,#102F78 0%,#087BC0 55%,#13B9CE 100%)' }}>
              {/* Decorative brand layer (static, no animation) */}
              <svg aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" preserveAspectRatio="none" viewBox="0 0 1200 320">
                <defs>
                  <radialGradient id="wa-glow" cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor="#13B9CE" stopOpacity="0.45" />
                    <stop offset="100%" stopColor="#13B9CE" stopOpacity="0" />
                  </radialGradient>
                  <pattern id="wa-dots" width="26" height="26" patternUnits="userSpaceOnUse">
                    <circle cx="2" cy="2" r="2" fill="#ffffff" opacity="0.16" />
                  </pattern>
                </defs>
                <rect width="1200" height="320" fill="url(#wa-dots)" />
                <circle cx="1080" cy="40" r="260" fill="url(#wa-glow)" />
                <circle cx="90" cy="300" r="200" fill="#F28A13" opacity="0.14" />
                <circle cx="1050" cy="60" r="120" fill="none" stroke="#ffffff" strokeOpacity="0.18" strokeWidth="2" />
                <circle cx="1050" cy="60" r="78" fill="none" stroke="#ffffff" strokeOpacity="0.12" strokeWidth="2" />
                <path d="M0 268 C 220 218, 420 312, 640 268 S 1020 218, 1200 258 L1200 320 L0 320 Z" fill="#ffffff" opacity="0.08" />
                <path d="M0 292 C 260 248, 480 326, 720 288 S 1040 252, 1200 282 L1200 320 L0 320 Z" fill="#F28A13" opacity="0.18" />
              </svg>

              <div className="relative flex items-center justify-between gap-3 border-b border-white/15 px-6 pt-5 sm:px-8">
                <div className="flex items-center gap-3">
                  <span className="flex h-11 w-11 items-center justify-center overflow-hidden rounded-xl bg-white shadow-md ring-1 ring-white/50">
                    <img src="https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w512" alt="شعار منصة معلوم" className="h-10 w-10 object-contain" loading="lazy" />
                  </span>
                  <span className="text-start leading-tight">
                    <span className="block text-base font-extrabold text-white">منصة معلوم</span>
                    <span className="block text-[11px] font-bold tracking-wide text-white/80">اكتشف • طوّر • تواصل</span>
                  </span>
                </div>
                <span className="hidden h-1.5 w-24 rounded-full sm:block" style={{ background: 'linear-gradient(90deg,#F28A13,#13B9CE)' }} aria-hidden="true" />
              </div>
              <div className="relative flex flex-col items-center gap-6 p-6 text-center sm:p-8 lg:flex-row lg:text-start">
                {/* Glossy 3D WhatsApp icon chip */}
                <div className="relative shrink-0">
                  <div className="absolute -inset-3 rounded-[2rem] bg-[#25D366]/30 blur-xl" aria-hidden="true" />
                  <div className="relative flex h-24 w-24 items-center justify-center rounded-[1.75rem] shadow-[0_18px_36px_-10px_rgba(18,140,126,0.8)] ring-1 ring-white/40" style={{ background: 'linear-gradient(145deg,#5BE584 0%,#25D366 45%,#128C7E 100%)' }}>
                    <div className="absolute inset-x-3 top-2 h-8 rounded-full bg-white/35 blur-[6px]" aria-hidden="true" />
                    <svg viewBox="0 0 32 32" className="relative h-14 w-14 drop-shadow-[0_3px_6px_rgba(0,0,0,0.35)]" fill="#ffffff" aria-hidden="true">
                      <path d="M16 3C9.4 3 4 8.3 4 14.9c0 2.6.8 5 2.4 7.1L4.6 29l7.2-1.9c1.3.7 2.7 1 4.2 1 6.6 0 12-5.3 12-11.9S22.6 3 16 3Zm5.9 16.9c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/>
                    </svg>
                    <span className="absolute -end-2 -top-2 flex h-7 w-7 items-center justify-center rounded-full bg-[#F28A13] text-xs font-extrabold text-white shadow-lg ring-2 ring-white">1</span>
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold text-white ring-1 ring-white/25">
                    <span className="h-2 w-2 rounded-full bg-[#F28A13] shadow-[0_0_0_4px_rgba(242,138,19,0.25)]" />
                    متاحون للرد على رسائلك
                  </span>
                  <h3 className="mt-3 text-2xl font-extrabold leading-snug text-white sm:text-3xl">حجز حصة من خلال التواصل على الواتساب</h3>
                  <p className="mx-auto mt-2 max-w-2xl text-sm leading-7 text-white/85 lg:mx-0">
                    إذا كنت تفضل حجز حصة مباشرة أو تريد الاستفسار عن الباقة التي تناسبك، تواصل معنا على الواتساب وسنساعدك في اختيار الموعد المناسب.
                  </p>
                  <div className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start">
                    {['رد سريع', 'اختيار الموعد المناسب', 'استفسار عن الباقات'].map((chip) => (
                      <span key={chip} className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-semibold text-white ring-1 ring-white/20">
                        <svg viewBox="0 0 20 20" className="h-3.5 w-3.5 text-[#13B9CE]" fill="currentColor" aria-hidden="true"><path fillRule="evenodd" d="M10 18a8 8 0 1 0 0-16 8 8 0 0 0 0 16Zm3.7-9.3a1 1 0 0 0-1.4-1.4L9 10.6 7.7 9.3a1 1 0 1 0-1.4 1.4l2 2a1 1 0 0 0 1.4 0l4-4Z" clipRule="evenodd"/></svg>
                        {chip}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex shrink-0 flex-col items-center gap-3">
                  {/* Chat bubble preview */}
                  <div className="relative hidden max-w-[220px] rounded-2xl rounded-bl-md bg-white px-4 py-3 text-start shadow-xl lg:block" aria-hidden="true">
                    <p className="text-[13px] font-semibold leading-6 text-[#102F78]">أهلًا بك في معلوم 👋<br/>تحب تحجز حصتك إمتى؟</p>
                    <span className="mt-1 flex items-center justify-end gap-1 text-[10px] font-medium text-gray-400">
                      الآن
                      <svg viewBox="0 0 18 12" className="h-3 w-4 text-[#13B9CE]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="m1 6 3.5 3.5L11 3"/><path d="m7 9.5 1 1L14.5 4"/></svg>
                    </span>
                  </div>
                  <a
                    href="https://wa.me/201060990370?text=أريد%20حجز%20حصة%20خصوصية%20في%20منصة%20معلوم"
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label="تواصل عبر واتساب لحجز حصة خصوصية"
                    className="group inline-flex items-center justify-center gap-2.5 rounded-full px-7 py-3.5 text-base font-extrabold text-white shadow-[0_16px_34px_-10px_rgba(18,140,126,0.9)] ring-1 ring-white/40 transition duration-200 hover:-translate-y-0.5 hover:shadow-[0_20px_40px_-10px_rgba(18,140,126,1)] focus:outline-none focus-visible:ring-4 focus-visible:ring-[#25D366]/60"
                    style={{ background: 'linear-gradient(135deg,#2BE070 0%,#25D366 45%,#128C7E 100%)' }}
                  >
                    <svg viewBox="0 0 32 32" className="h-6 w-6 transition group-hover:scale-110" fill="currentColor" aria-hidden="true">
                      <path d="M16 3C9.4 3 4 8.3 4 14.9c0 2.6.8 5 2.4 7.1L4.6 29l7.2-1.9c1.3.7 2.7 1 4.2 1 6.6 0 12-5.3 12-11.9S22.6 3 16 3Zm5.9 16.9c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.4-.7-2.9-1.2-4.7-4.1-4.9-4.3-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .6l-.4.6-.4.5c-.1.1-.3.3-.1.6.2.3.8 1.4 1.8 2.2 1.2 1.1 2.3 1.5 2.6 1.6.3.1.5.1.7-.1l1-1.2c.2-.3.4-.2.7-.1l2.1 1c.3.2.5.3.6.4 0 .1 0 .7-.2 1.3Z"/>
                    </svg>
                    تواصل عبر واتساب
                  </a>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  )
}
