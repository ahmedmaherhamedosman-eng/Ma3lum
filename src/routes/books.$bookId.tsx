import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { useFawaterkCheckout } from "@/hooks/useFawaterkCheckout";
import { formatPrice } from "@/lib/currency";
import { getGoogleDriveEmbedUrl, isGoogleDriveUrl } from "@/lib/mediaLinks";
import { BookOpen, Building2, Download, ExternalLink, Eye, Maximize2, Minimize2, X } from "lucide-react";
import { ManualPaymentDialog } from "@/components/ManualPaymentDialog";

export const Route = createFileRoute("/books/$bookId")({
  component: BookDetailsPage,
});

type Book = Tables<"books">;

function BookDetailsPage() {
  const { bookId } = Route.useParams();
  const navigate = useNavigate();
  const [book, setBook] = useState<Book | null>(null);
  const [loading, setLoading] = useState(true);
  const [userId, setUserId] = useState<string | null>(null);
  const [userEmail, setUserEmail] = useState<string | undefined>();
  const [purchased, setPurchased] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewLoading, setPreviewLoading] = useState(false);
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [bankTransferOpen, setBankTransferOpen] = useState(false);
  const { openCheckout, loading: checkoutLoading } = useFawaterkCheckout();

  // Detect ?purchase=success returning from Stripe
  useEffect(() => {
    const url = new URL(window.location.href);
    if (url.searchParams.get("purchase") === "success") {
      toast.success("🎉 تم الشراء بنجاح! الكتاب متاح الآن للتحميل.");
      url.searchParams.delete("purchase");
      window.history.replaceState({}, "", url.toString());
    }
  }, []);

  useEffect(() => {
    (async () => {
      const { data: { session } } = await supabase.auth.getSession();
      setUserId(session?.user?.id ?? null);
      setUserEmail(session?.user?.email);

      const { data } = await supabase
        .from("books")
        .select("*")
        .eq("id", bookId)
        .eq("is_published", true)
        .maybeSingle();

      if (!data) {
        setLoading(false);
        return;
      }
      setBook(data);

      // Increment views (best-effort)
      supabase.from("books").update({ views_count: (data.views_count || 0) + 1 }).eq("id", bookId).then();

      if (session?.user && !data.is_free) {
        const { data: purchase } = await supabase
          .from("book_purchases")
          .select("id")
          .eq("user_id", session.user.id)
          .eq("book_id", bookId)
          .maybeSingle();
        setPurchased(!!purchase);
      }

      setLoading(false);
    })();
  }, [bookId]);

  const resolveBookPdfUrl = async (): Promise<string | null> => {
    if (!book) return null;
    if (book.pdf_path) {
      const { data, error } = await supabase.storage
        .from("books")
        .createSignedUrl(book.pdf_path, 60 * 60);
      if (error || !data?.signedUrl) {
        console.error("Signed URL error:", error);
        toast.error("تعذر إنشاء رابط الملف");
        return null;
      }
      return data.signedUrl;
    }
    return book.pdf_url || null;
  };

  const handlePreview = async () => {
    if (!book) return;
    if (!book.is_free && !purchased) {
      toast.error("يجب شراء الكتاب أولاً لمعاينته");
      return;
    }
    if (previewOpen && previewUrl) {
      setPreviewOpen(false);
      setPreviewFullscreen(false);
      return;
    }
    if (previewUrl) {
      setPreviewOpen(true);
      return;
    }
    setPreviewLoading(true);
    try {
      const url = await resolveBookPdfUrl();
      if (!url) {
        toast.error("ملف الكتاب غير متاح حالياً");
        return;
      }
      const embedUrl = isGoogleDriveUrl(url) ? getGoogleDriveEmbedUrl(url) || url : url;
      setPreviewUrl(embedUrl);
      setPreviewOpen(true);
    } finally {
      setPreviewLoading(false);
    }
  };

  const handleDownload = async () => {
    if (!book) return;
    if (!book.is_free && !purchased) {
      toast.error("يجب شراء الكتاب أولاً");
      return;
    }
    const openUrl = await resolveBookPdfUrl();
    if (!openUrl) {
      toast.error("ملف الكتاب غير متاح حالياً");
      return;
    }
    await supabase.from("books").update({ downloads_count: (book.downloads_count || 0) + 1 }).eq("id", book.id);
    window.open(openUrl, "_blank");
  };

  const handlePurchase = async () => {
    if (!userId) {
      toast.error("سجّل دخولك أولاً للشراء");
      navigate({ to: "/login" });
      return;
    }
    if (!book) return;
    await openCheckout({
      kind: "book",
      bookId: book.id,
      customerEmail: userEmail,
      successUrl: `${window.location.origin}/books/${book.id}?purchase=success`,
      cancelUrl: `${window.location.origin}/books/${book.id}`,
    });
  };

  if (loading) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <div className="text-muted-foreground">جاري التحميل...</div>
      </div>
    );
  }

  if (!book) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center px-4">
        <div className="text-center bg-card rounded-2xl border border-border p-8 max-w-md">
          <div className="text-5xl mb-3">📕</div>
          <h1 className="text-xl font-bold text-foreground mb-2">الكتاب غير موجود</h1>
          <Link to="/books" className="text-primary hover:underline text-sm">العودة للمكتبة</Link>
        </div>
      </div>
    );
  }

  const canDownload = book.is_free || purchased;

  return (
    <div className="min-h-[80vh] bg-background py-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link to="/books" className="inline-flex items-center text-sm text-muted-foreground hover:text-primary mb-6">
          ← العودة للمكتبة
        </Link>

        <div className="grid md:grid-cols-[300px_1fr] gap-8">
          {/* Cover */}
          <div className="aspect-[3/4] bg-gradient-to-br from-primary/10 to-warm/10 rounded-2xl overflow-hidden flex items-center justify-center text-7xl shadow-lg">
            {book.cover_url ? (
              <img src={book.cover_url} alt={book.title} className="w-full h-full object-cover" />
            ) : (
              <span>📕</span>
            )}
          </div>

          {/* Details */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              {book.is_free ? (
                <span className="text-xs font-bold bg-emerald-500 text-white rounded-full px-3 py-1">🆓 مجاني</span>
              ) : (
                <span className="text-xs font-bold bg-warm text-warm-foreground rounded-full px-3 py-1">{formatPrice(book.price, book.currency)}</span>
              )}
              <span className="text-xs bg-muted text-muted-foreground rounded-full px-3 py-1">{book.education_level}</span>
            </div>

            <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{book.title}</h1>
            {book.author && <p className="text-muted-foreground">✍️ المؤلف: {book.author}</p>}

            {book.description && (
              <p className="text-foreground/80 leading-relaxed">{book.description}</p>
            )}

            <div className="flex flex-wrap gap-4 text-sm text-muted-foreground border-y border-border py-3">
              {book.pages_count > 0 && <span>📄 {book.pages_count} صفحة</span>}
              {book.file_size_mb > 0 && <span>💾 {book.file_size_mb} MB</span>}
              <span>👁️ {book.views_count} مشاهدة</span>
              <span>⬇️ {book.downloads_count} تحميل</span>
            </div>

            {canDownload ? (
              <div className="flex flex-wrap items-center gap-3">
                {(book.pdf_path || book.pdf_url) && (
                  <Button
                    variant="outline"
                    size="lg"
                    onClick={handlePreview}
                    disabled={previewLoading}
                    className="w-full sm:w-auto gap-2 border-[#2455B8]/40 text-[#17275B] hover:bg-[#2455B8]/10 dark:text-slate-100"
                  >
                    <Eye size={18} className="text-[#2455B8]" />
                    {previewLoading ? "جاري فتح المعاينة..." : previewOpen ? "إخفاء المعاينة" : "معاينة الكتاب"}
                  </Button>
                )}
                <Button variant="hero" size="lg" onClick={handleDownload} className="w-full sm:w-auto gap-2">
                  <Download size={18} />
                  تحميل الكتاب PDF
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <Button variant="hero" size="lg" onClick={handlePurchase} disabled={checkoutLoading} className="w-full sm:w-auto">
                    {checkoutLoading ? "جاري التحويل للدفع..." : `💳 شراء بـ ${formatPrice(book.price, book.currency)}`}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="lg"
                    onClick={() => {
                      if (!userId) {
                        toast.error("سجّل دخولك أولاً للشراء");
                        navigate({ to: "/login" });
                        return;
                      }
                      setBankTransferOpen(true);
                    }}
                    className="w-full sm:w-auto gap-2 border-[#2455B8]/30 text-[#17275B] hover:bg-[#2455B8]/5 dark:text-slate-100"
                  >
                    <Building2 size={17} className="text-[#2455B8]" />
                    <span>تحويل بنكي / STC Pay / InstaPay</span>
                  </Button>
                </div>
                <p className="text-xs text-muted-foreground">
                  🔒 ادفع عبر البطاقة (Stripe) أو التحويل البنكي وSTC Pay وInstaPay
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Inline Book PDF Preview */}
        {previewOpen && previewUrl && (
          <div
            className={
              previewFullscreen
                ? "fixed inset-0 z-50 bg-background p-3 sm:p-5 flex flex-col gap-3"
                : "mt-8 rounded-2xl border border-slate-200 dark:border-slate-800 bg-card shadow-lg overflow-hidden"
            }
          >
            <div className="flex flex-wrap items-center justify-between gap-2 bg-[#17275B] text-white px-4 py-3 rounded-t-xl">
              <div className="flex items-center gap-2 min-w-0">
                <BookOpen size={18} className="text-[#F28B19] shrink-0" />
                <span className="font-bold text-sm truncate">معاينة: {book.title}</span>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <a
                  href={previewUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                >
                  <ExternalLink size={14} />
                  <span className="hidden sm:inline">نافذة جديدة</span>
                </a>
                <button
                  type="button"
                  onClick={() => setPreviewFullscreen(!previewFullscreen)}
                  className="inline-flex items-center gap-1 rounded-lg bg-white/10 hover:bg-white/20 px-2.5 py-1.5 text-xs font-semibold transition-colors"
                >
                  {previewFullscreen ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
                  <span className="hidden sm:inline">{previewFullscreen ? "تصغير" : "ملء الشاشة"}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPreviewOpen(false);
                    setPreviewFullscreen(false);
                  }}
                  aria-label="إغلاق المعاينة"
                  className="inline-flex items-center justify-center rounded-lg bg-white/10 hover:bg-rose-500/80 p-1.5 transition-colors"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
            <div className={previewFullscreen ? "flex-1 w-full bg-white rounded-b-xl overflow-hidden" : "h-[75vh] min-h-[500px] w-full bg-white"}>
              <iframe
                src={previewUrl}
                title={`معاينة ${book.title}`}
                className="w-full h-full border-0"
              />
            </div>
          </div>
        )}
      </div>

      <ManualPaymentDialog
        open={bankTransferOpen}
        onClose={() => setBankTransferOpen(false)}
        userId={userId}
        kind="book"
        bookId={book.id}
        itemTitle={book.title}
        amount={Number(book.price)}
        currency={book.currency}
      />
    </div>
  );
}
