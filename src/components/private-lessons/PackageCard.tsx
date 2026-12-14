import React, { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { ArrowLeft, BookOpen, Check, Clock3, GraduationCap, MessageCircle, Sparkles, Star, Target, Users } from 'lucide-react'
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

export default function PackageCard({ pkg }:{pkg:Package}){
  const { isLoading: authLoading } = useAuth()
  const { setSelectedPackage } = useSelectedPackage()
  const navigate = useNavigate()
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const theme = useMemo(() => {
    const n = `${pkg.name} ${pkg.badge || ''} ${pkg.short_description || ''}`.toLowerCase()
    if (n.includes('قرآن') || n.includes('قران') || n.includes('تجويد') || n.includes('حفظ'))
      return { Icon: BookOpen, title: 'حفظ وتسميع وتجويد', chip: 'from-[#13B9CE] via-[#087BC0] to-[#102F78]', glow: 'shadow-[#087BC0]/40' }
    if (n.includes('مميز') || n.includes('vip') || n.includes('premium'))
      return { Icon: Sparkles, title: 'خطة مميزة', chip: 'from-[#F28A13] via-[#f59e0b] to-[#087BC0]', glow: 'shadow-[#F28A13]/40' }
    if (n.includes('تدريب') || n.includes('تحضير') || n.includes('تخصص'))
      return { Icon: Target, title: 'تدريب متعمق', chip: 'from-[#F28A13] to-[#102F78]', glow: 'shadow-[#F28A13]/40' }
    return { Icon: GraduationCap, title: 'خطة مرنة', chip: 'from-[#13B9CE] to-[#102F78]', glow: 'shadow-[#13B9CE]/40' }
  }, [pkg.badge, pkg.name, pkg.short_description])

  const sessions = pkg.sessions_count ?? 0
  const perSession = sessions > 0 ? pkg.price / sessions : null
  const isFeatured = Boolean(pkg.badge) || sessions >= 8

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

  const handleWhatsAppBooking = () => {
    const message = `أريد حجز باقة ${pkg.name} (${pkg.price.toLocaleString()} ر.س). أود الاستفسار عن التفاصيل والتأكيد على الموعد.`
    window.open(`https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(message)}`, '_blank', 'noopener,noreferrer')
  }

  const { Icon } = theme
  return (
    <motion.article layout whileHover={{ y: -8 }} transition={{ type: 'spring', stiffness: 260, damping: 20 }}
      className={`group relative overflow-hidden rounded-[28px] border bg-white shadow-[0_20px_55px_rgba(16,47,120,0.14)] dark:bg-slate-900 ${isFeatured ? 'border-[#13B9CE]/60 ring-2 ring-[#13B9CE]/25' : 'border-slate-200 dark:border-slate-700'}`}>
      {/* Brand header */}
      <div className="relative overflow-hidden bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] px-5 pb-5 pt-5 text-white">
        <div className="pointer-events-none absolute -left-8 -top-10 h-32 w-32 rounded-full bg-white/15 blur-xl" />
        <div className="pointer-events-none absolute -bottom-12 right-10 h-28 w-28 rounded-full bg-[#F28A13]/30 blur-xl" />
        <div className="relative flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className={`relative flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br ${theme.chip} shadow-lg ${theme.glow} ring-2 ring-white/70`}>
              <span className="pointer-events-none absolute inset-x-2 top-1 h-4 rounded-full bg-white/35 blur-[2px]" />
              <Icon className="relative h-7 w-7 text-white drop-shadow" strokeWidth={2.2} />
            </span>
            <div>
              <p className="text-[11px] font-bold text-white/80">{theme.title}</p>
              <h3 className="mt-0.5 text-lg font-black leading-snug">{pkg.name}</h3>
            </div>
          </div>
          {pkg.badge ? (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-[#F28A13] px-2.5 py-1 text-[11px] font-black text-white shadow-md">
              <Star size={12} fill="currentColor" />{pkg.badge}
            </span>
          ) : null}
        </div>
        {pkg.short_description ? <p className="relative mt-3 text-sm leading-6 text-white/90">{pkg.short_description}</p> : null}
      </div>

      <div className="relative p-5">
        {pkg.image_url ? (
          <div className="-mt-1 mb-4 overflow-hidden rounded-2xl border border-slate-200 shadow-sm dark:border-slate-700">
            <img src={pkg.image_url} alt={pkg.name} className="h-36 w-full object-cover transition duration-300 group-hover:scale-105" loading="lazy" />
          </div>
        ) : null}

        <div className="grid grid-cols-2 gap-2.5">
          <div className="rounded-2xl bg-[#087BC0]/10 p-3 dark:bg-[#087BC0]/20">
            <div className="flex items-center gap-1.5 text-[#087BC0] dark:text-[#13B9CE]"><Users size={15} /><span className="text-[11px] font-bold">عدد الحصص</span></div>
            <p className="mt-1 text-xl font-black text-[#102F78] dark:text-white">{sessions} <span className="text-xs font-bold text-slate-500">حصة</span></p>
          </div>
          <div className="rounded-2xl bg-[#F28A13]/10 p-3 dark:bg-[#F28A13]/20">
            <div className="flex items-center gap-1.5 text-[#F28A13]"><Clock3 size={15} /><span className="text-[11px] font-bold">مدة الحصة</span></div>
            <p className="mt-1 text-xl font-black text-[#102F78] dark:text-white">{pkg.duration_minutes ?? 0} <span className="text-xs font-bold text-slate-500">دقيقة</span></p>
          </div>
        </div>

        <ul className="mt-4 space-y-2.5 text-sm text-slate-600 dark:text-slate-300">
          {(pkg.features && pkg.features.length > 0 ? pkg.features : ['جلسات مخصصة', 'تخطيط فردي', 'متابعة مستمرة']).slice(0, 4).map((feature, i) => (
            <li key={`${pkg.id}-${i}`} className="flex items-start gap-2">
              <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#13B9CE] to-[#087BC0] text-white shadow-sm"><Check size={12} strokeWidth={3.5} /></span>
              <span className="leading-6">{feature}</span>
            </li>
          ))}
        </ul>

        <div className="mt-5 flex items-end justify-between gap-3 rounded-2xl border border-[#102F78]/10 bg-gradient-to-l from-[#102F78]/5 to-[#13B9CE]/10 p-4 dark:border-white/10">
          <div>
            <p className="text-[11px] font-bold text-slate-500">السعر الإجمالي</p>
            <p className="mt-1 flex items-baseline gap-1.5">
              <span className="text-4xl font-black text-[#102F78] dark:text-white">{pkg.price.toLocaleString()}</span>
              <span className="text-sm font-bold text-[#087BC0]">ر.س</span>
            </p>
            {perSession ? <p className="mt-1 text-xs font-semibold text-slate-500">يعني {perSession.toLocaleString(undefined,{maximumFractionDigits:0})} ر.س للحصة الواحدة</p> : null}
          </div>
          {pkg.old_price ? <span className="text-sm text-slate-400 line-through">{pkg.old_price.toLocaleString()} ر.س</span> : null}
        </div>

        {error && <div className="mt-3 text-sm font-medium text-red-600">{error}</div>}

        <button onClick={handleBook} aria-label={`احجز الآن ${pkg.name}`} disabled={loading || authLoading}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-l from-[#102F78] via-[#087BC0] to-[#13B9CE] px-5 py-3.5 text-base font-black text-white shadow-lg shadow-[#087BC0]/35 transition hover:-translate-y-0.5 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#13B9CE] disabled:cursor-not-allowed disabled:opacity-60 active:scale-[0.98]">
          <span>{loading ? 'جاري المعالجة...' : 'احجز وادفع الآن'}</span><ArrowLeft size={17} />
        </button>
        <button type="button" onClick={handleWhatsAppBooking} aria-label={`الحجز عبر الواتساب ${pkg.name}`}
          className="mt-3 flex w-full items-center justify-center gap-2 rounded-2xl border-2 border-emerald-500/70 bg-emerald-50 px-5 py-3 text-base font-bold text-emerald-700 transition hover:bg-emerald-100 focus:outline-none focus:ring-2 focus:ring-emerald-500 dark:bg-emerald-950/30 dark:text-emerald-400">
          <span>استفسر عبر واتساب</span><MessageCircle size={16} />
        </button>
      </div>
    </motion.article>
  )
}
