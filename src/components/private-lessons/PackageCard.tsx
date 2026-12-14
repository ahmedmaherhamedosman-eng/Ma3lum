import React, { useMemo, useState } from 'react'
import { ArrowLeft, BookOpen, Check, Clock, GraduationCap, MessageCircle, Sparkles, Star, Target } from 'lucide-react'
import { useAuth } from '@/hooks/useAuth'
import { useSelectedPackage } from '@/context/SelectedPackageContext'
import { useNavigate } from '@tanstack/react-router'

const WHATSAPP_NUMBER = '201060990370'

export type Package = {
  id: string
  name: string
  badge?: string | null
  short_description?: string | null
  price: number
  old_price?: number | null
  discount_percent?: number | null
  sessions_count?: number | null
  duration_minutes?: number | null
  features?: string[] | null
  color?: string | null
  image_url?: string | null
  direct_booking?: boolean | null
}

// Package card mirrors the CourseCard design exactly (vertical card,
// same cover height, wave, pill, body, footer and CTA); price stays hidden.
export default function PackageCard({ pkg }:{pkg:Package}){
  const { isLoading: authLoading } = useAuth()
  const { setSelectedPackage } = useSelectedPackage()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const theme = useMemo(() => {
    const n = `${pkg.name} ${pkg.badge || ''} ${pkg.short_description || ''}`.toLowerCase()
    if (n.includes('قرآن') || n.includes('قران') || n.includes('تجويد') || n.includes('حفظ'))
      return { Icon: BookOpen, title: 'حفظ وتسميع وتجويد' }
    if (n.includes('مميز') || n.includes('vip') || n.includes('premium'))
      return { Icon: Sparkles, title: 'خطة مميزة' }
    if (n.includes('تدريب') || n.includes('تحضير') || n.includes('تخصص'))
      return { Icon: Target, title: 'تدريب متعمق' }
    return { Icon: GraduationCap, title: 'خطة مرنة' }
  }, [pkg.badge, pkg.name, pkg.short_description])

  const sessions = pkg.sessions_count ?? 0
  const displayedFeatures = [
    ...(pkg.features && pkg.features.length > 0 ? pkg.features : ['جلسات مخصصة', 'تخطيط فردي', 'متابعة مستمرة']),
    '',
    '',
    '',
    '',
  ].slice(0, 4)

  const handleBook = async () => {
    if (loading || authLoading) return
    setError(null); setLoading(true)
    try{
      try { localStorage.setItem('selectedPackageId', pkg.id) } catch (e) {}
      setSelectedPackage(pkg.id)
      navigate({ to: pkg.direct_booking ? '/private-lessons/checkout' : '/private-lessons/confirm', search: { packageId: pkg.id } })
    }catch(e:any){ setError(e?.message || 'حدث خطأ أثناء المتابعة') }
    finally{ setLoading(false) }
  }

  // Native anchor href (not window.open) so popup blockers / PWA shells
  // cannot swallow the tap; wa.me deep-links into WhatsApp on mobile.
  const whatsappHref = `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
    `أريد حجز باقة ${pkg.name}. أود الاستفسار عن التفاصيل والتأكيد على الموعد.`,
  )}`

  const { Icon } = theme
  return (
    <article
      className="group relative flex h-full flex-col overflow-hidden rounded-[1.6rem] border-2 border-[#1649A8]/75 bg-gradient-to-b from-white via-white to-sky-50/40 text-slate-900 shadow-[0_14px_34px_-14px_rgba(11,59,145,0.25)] transition-[transform,border-color] duration-300 hover:-translate-y-1.5 hover:border-[#0B3B91] hover:shadow-[0_24px_50px_-16px_rgba(11,59,145,0.36)] dark:border-blue-500/40 dark:from-slate-900 dark:via-slate-900 dark:to-slate-950 dark:text-slate-100"
    >
      {/* Top cover, same height as course cards */}
      <button
        type="button"
        onClick={handleBook}
        disabled={loading || authLoading}
        className="relative h-48 w-full cursor-pointer overflow-hidden bg-[#072462] text-start disabled:opacity-70 sm:h-52"
        aria-label={`حجز باقة ${pkg.name}`}
      >
        {pkg.image_url ? (
          <img
            src={pkg.image_url}
            alt={pkg.name}
            width={800}
            height={450}
            loading="lazy"
            decoding="async"
            className="h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-105"
          />
        ) : (
          <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-[#102F78] via-[#087BC0] to-[#13B9CE]" aria-hidden="true">
            <Icon className="h-20 w-20 text-white/90" strokeWidth={1.6} />
          </div>
        )}

        <div className="absolute inset-0 bg-gradient-to-t from-[#072462]/55 via-transparent to-[#072462]/25" />

        {/* Top badges */}
        <div className="absolute inset-x-3 top-3 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 rounded-full border border-white/20 bg-[#0B3B91]/90 px-2.5 py-1 text-[10px] font-bold text-white shadow-sm">
            <Star className="h-3 w-3 fill-amber-400 text-amber-400" />
            {pkg.badge || 'باقة مميزة'}
          </span>

          <span className="inline-flex max-w-[52%] items-center gap-1.5 truncate rounded-full bg-white/95 px-2.5 py-1 text-[11px] font-bold text-slate-900 shadow-sm dark:bg-slate-950/90 dark:text-slate-100">
            <Icon className="h-3.5 w-3.5 shrink-0 text-[#0B3B91] dark:text-sky-400" />
            <span className="truncate">{theme.title}</span>
          </span>
        </div>

        {/* Signature Blue/Orange Wave + White Arch Transition (same as CourseCard) */}
        <svg
          viewBox="0 0 400 54"
          preserveAspectRatio="none"
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -bottom-px h-11 w-full"
        >
          <path d="M0,18 Q200,52 400,14 L400,54 L0,54 Z" fill="#F59E0B" fillOpacity="0.92" />
          <path d="M0,28 Q200,4 400,28 L400,54 L0,54 Z" className="fill-white dark:fill-slate-900" />
        </svg>

        {/* Centered Orange Pill: sessions instead of price (price hidden) */}
        <div className="pointer-events-none absolute inset-x-0 bottom-1 flex justify-center">
          <span className="rounded-full bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-0.5 text-[11px] font-extrabold text-white shadow-md ring-2 ring-white dark:ring-slate-900">
            {sessions} {sessions === 1 ? 'حصة' : 'حصص'}
          </span>
        </div>
      </button>

      {/* Body */}
      <div className="flex flex-1 flex-col px-4 pb-4 pt-1.5 sm:px-5 sm:pb-5">
        <button
          type="button"
          onClick={handleBook}
          disabled={loading || authLoading}
          className="cursor-pointer text-center disabled:opacity-70"
        >
          <h3 className="line-clamp-2 min-h-[3.1rem] text-[1.08rem] font-extrabold leading-snug tracking-tight text-slate-900 transition-colors group-hover:text-[#0B3B91] dark:text-white dark:group-hover:text-sky-400 sm:text-lg">
            {pkg.name}
          </h3>
        </button>

        <div className="my-2 flex items-center justify-center gap-2">
          <span className="h-px w-8 bg-blue-200 dark:bg-blue-800" />
          <Icon className="h-4 w-4 text-[#0B3B91]/80 dark:text-sky-400/80" />
          <span className="h-px w-8 bg-blue-200 dark:bg-blue-800" />
        </div>

        <p className="line-clamp-2 min-h-[2.35rem] text-center text-xs leading-relaxed text-slate-600 dark:text-slate-300">
          {pkg.short_description || ' '}
        </p>

        {/* Sessions & duration row (same chips as course lessons/rating row) */}
        <div className="mt-3.5 flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-200/80 bg-orange-50 px-3 py-1 text-[11px] font-bold text-orange-800 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-200">
            <BookOpen className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
            {sessions} {sessions === 1 ? 'حصة' : 'حصص'}
          </span>

          <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 px-2.5 py-1 text-[11px] font-semibold text-[#0B3B91] dark:bg-blue-500/15 dark:text-sky-300">
            <Clock className="h-3.5 w-3.5" />
            {pkg.duration_minutes ?? 0} دقيقة
          </span>
        </div>

        <ul className="mt-3 grid gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
          {displayedFeatures.map((feature, i) => (
            <li key={`${pkg.id}-${i}`} className={`flex h-5 items-center gap-2 ${feature ? '' : 'invisible'}`} aria-hidden={!feature}>
              <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#13B9CE] to-[#087BC0] text-white shadow-sm"><Check size={10} strokeWidth={3.5} /></span>
              <span className="line-clamp-1" title={feature || undefined}>{feature || ' '}</span>
            </li>
          ))}
        </ul>

        {error && <div className="mt-3 text-center text-sm font-medium text-red-600">{error}</div>}

        {/* Footer: Ma3lum Branding + CTA (same as CourseCard) */}
        <div className="mt-auto space-y-2.5 pt-3.5">
          <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-800">
            <span className="truncate text-[11px] font-bold text-slate-700 dark:text-slate-300">
              حصص خصوصية مباشرة
            </span>
            <div className="flex shrink-0 items-center gap-1.5">
              <span className="text-[10px] font-semibold text-[#0B3B91] dark:text-sky-400">
                معلوم التعليمية
              </span>
              <img
                src="https://drive.google.com/thumbnail?id=1eMvZurnLD1n2o3s314RXsterH5b195b8&sz=w128"
                alt="شعار معلوم"
                width={96}
                height={96}
                loading="lazy"
                decoding="async"
                className="h-6 w-auto object-contain"
              />
            </div>
          </div>

          <button
            type="button"
            onClick={handleBook}
            disabled={loading || authLoading}
            aria-label={`احجز الآن ${pkg.name}`}
            className="inline-flex w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-gradient-to-l from-amber-500 to-orange-500 px-4 py-2.5 text-xs font-extrabold text-white shadow-md shadow-amber-500/25 transition-all hover:from-amber-600 hover:to-orange-600 hover:shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0B3B91] focus-visible:ring-offset-2 disabled:opacity-50"
          >
            <span>{loading ? 'جاري المعالجة...' : 'احجز وادفع الآن'}</span>
            {!loading && <ArrowLeft className="h-3.5 w-3.5 transition-transform duration-200 group-hover:-translate-x-0.5" />}
          </button>

          <a
            href={whatsappHref}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`الحجز عبر الواتساب ${pkg.name}`}
            className="inline-flex min-h-[44px] w-full cursor-pointer items-center justify-center gap-1.5 rounded-full text-[11px] font-bold text-emerald-700 transition hover:bg-emerald-50 hover:text-emerald-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#13B9CE] dark:text-emerald-400 dark:hover:bg-emerald-500/10"
          >
            <MessageCircle className="h-3.5 w-3.5" />
            استفسر عبر واتساب
          </a>
        </div>
      </div>
    </article>
  )
}
