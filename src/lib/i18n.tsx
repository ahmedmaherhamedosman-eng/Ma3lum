import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";

export type Language = "ar" | "en" | "fr";

const STORAGE_KEY = "ma3loom-lang";

const translations = {
  ar: {
    // Brand & Common
    "brand.name": "معلوم",
    "brand.subtitle": "منصة تعليمية",
    "brand.footerSubtitle": "منصة تعليمية عربية متكاملة",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.select": "اللغة",

    // Navigation & Header
    "nav.home": "الرئيسية",
    "nav.courses": "الكورسات",
    "nav.privateLessons": "حصص خصوصية",
    "nav.blog": "المدونة",
    "nav.contact": "تواصل معنا",
    "nav.more": "المزيد",
    "nav.play": "الألعاب التعليمية",
    "nav.books": "الكتب",
    "nav.teachWithUs": "انضم كمعلم",
    "nav.quizzes": "الاختبارات",
    "nav.login": "تسجيل الدخول",
    "nav.signup": "حساب مجاني",
    "nav.enter": "دخول",
    "nav.newAccount": "حساب جديد",
    "nav.dashboard": "لوحتي",
    "nav.myCourses": "كورساتي",
    "nav.myResults": "نتائجي",
    "nav.certificates": "شهاداتي",
    "nav.profile": "ملفي الشخصي",
    "nav.admin": "لوحة الإدارة",
    "nav.teacher": "لوحة المعلم",
    "nav.logout": "تسجيل الخروج",
    "nav.cart": "سلة الشراء",
    "nav.menu": "القائمة",

    // Install App
    "install.full": "تثبيت التطبيق على الجوال",
    "install.compact": "تثبيت التطبيق",
    "install.short": "تثبيت",
    "install.success": "تم تثبيت تطبيق معلوم بنجاح!",

    // Footer
    "footer.description": "نمكن الطلاب في الوطن العربي من التعلم بأسلوب حديث وتفاعلي عبر كورسات متخصصة، حصص مباشرة، وألعاب تعليمية ممتعة.",
    "footer.followUs": "تابعنا على",
    "footer.quickLinks": "روابط سريعة",
    "footer.explore": "استكشف المنصة",
    "footer.contactUs": "تواصل معنا",
    "footer.categories": "التصنيفات",
    "footer.ebooks": "الكتب الإلكترونية",
    "footer.interactiveQuizzes": "الاختبارات التفاعلية",
    "footer.about": "عن معلوم",
    "footer.privacy": "سياسة الخصوصية",
    "footer.terms": "الشروط والأحكام",
    "footer.refund": "سياسة الاسترجاع",

    // Home Page
    "home.badge": "منصة معلوم — تعلّم بدون حدود",
    "home.heroTitle": "تعلّم بلا حدود",
    "home.heroHighlight": "مع معلوم",
    "home.heroSubtitle": "منصة تعليمية عربية متكاملة لطلاب المدارس والجامعات. كورسات في جميع التخصصات مع اختبارات وشهادات معتمدة.",
    "home.browseCourses": "تصفح الكورسات",
    "home.startFree": "سجّل مجاناً",
    "home.myDashboard": "لوحتي التعليمية",
    "home.statStudents": "طالب مسجل",
    "home.statCourses": "كورس متاح",
    "home.statLessons": "درس تعليمي",
    "home.liveBadge": "بث مباشر",
    "home.liveTitle": "حصص مباشرة قادمة",
    "home.liveSubtitle": "احجز مكانك الآن وانضم في الموعد",
    "home.liveViewAll": "عرض كل الحصص",
    "home.bookNow": "احجز الآن",
    "home.minute": "دقيقة",
    "home.featuresBadge": "✨ مميزات المنصة",
    "home.whyPrefix": "ليه",
    "home.whySuffix": "؟",
    "home.featuresSubtitle": "نقدم تجربة تعليمية متكاملة تجمع بين المحتوى العالي الجودة والتكنولوجيا الحديثة",
    "home.feat1Title": "فيديوهات تعليمية",
    "home.feat1Desc": "محتوى مرئي عالي الجودة مع إمكانية المشاهدة في أي وقت",
    "home.feat2Title": "اختبارات تفاعلية",
    "home.feat2Desc": "قيّم مستواك بعد كل درس واحصل على نتائجك فوراً",
    "home.feat3Title": "شهادات إتمام",
    "home.feat3Desc": "احصل على شهادة معتمدة بعد إتمام كل كورس بنجاح",
    "home.feat4Title": "مجتمع تعليمي",
    "home.feat4Desc": "تواصل مع المعلمين والطلاب وشارك في النقاشات",
    "home.feat5Title": "متوافق مع الموبايل",
    "home.feat5Desc": "تعلم من أي جهاز — كمبيوتر، تابلت، أو موبايل",
    "home.feat6Title": "محتوى متدرج",
    "home.feat6Desc": "دروس مرتبة بعناية من الأسهل للأصعب لضمان الفهم",
    "home.coursesBadge": "📚 الكورسات",
    "home.featuredCourses": "أحدث الكورسات",
    "home.featuredSubtitle": "اختر من بين أفضل الكورسات المتاحة",
    "home.viewAll": "عرض الكل",
    "home.viewAllCourses": "عرض كل الكورسات",
    "home.noCourses": "لا توجد كورسات منشورة بعد. ابدأ بإضافة كورس من لوحة التحكم.",
    "home.blogBadge": "📖 المدونة",
    "home.latestPosts": "أحدث المقالات",
    "home.blogSubtitle": "اقرأ آخر النصائح والمقالات التعليمية",
    "home.allPosts": "كل المقالات",
    "home.readMore": "اقرأ المزيد",
    "home.ctaBadge": "انضم لآلاف الطلاب",
    "home.ctaTitle": "ابدأ رحلتك التعليمية اليوم",
    "home.ctaSubtitle": "سجّل مجاناً وابدأ التعلم فوراً. لا تحتاج بطاقة ائتمان.",
    "home.ctaButton": "سجّل الآن مجاناً",

    // Course Card
    "card.enrolled": "مشترك",
    "card.enterCourse": "ادخل للكورس",
    "card.startLearning": "ابدأ التعلم",
    "card.subscribe": "اشترك",
    "card.rating": "تقييم",

    // Courses Page
    "courses.title": "جميع الكورسات",
    "courses.subtitle": "اكتشف كورسات مصممة بعناية لمساعدتك على إتقان المهارات وبناء مستقبلك",
    "courses.searchPlaceholder": "ابحث عن كورس أو مدرس...",
    "courses.noResults": "لا توجد كورسات مطابقة لبحثك",
    "courses.free": "مجاني",
    "courses.lesson": "درس",
    "courses.lessons": "دروس",
    "courses.enrollNow": "سجل الآن",

    // Dashboard
    "dashboard.greetingMorning": "صباح الخير",
    "dashboard.greetingEvening": "مساء الخير",
    "dashboard.resumeLearning": "استكمل التعلم",
    "dashboard.streakDays": "يوم متتالي",
    "dashboard.myCourses": "كورساتي",
    "dashboard.completedCourses": "كورس مكتمل",
    "dashboard.certificates": "شهادة معتمدة",
    "dashboard.learningTime": "وقت التعلم",
    "dashboard.scheduledSessions": "حصصك المباشرة المجدولة",
    "dashboard.joinSession": "دخول الحصة",
    "dashboard.continueLearning": "أكمل التعلم",
    "dashboard.startNewCourses": "ابدأ كورساتك الجديدة",
    "dashboard.privateBookings": "حصصي الخصوصية",
    "dashboard.recommended": "مقترحة لك",
    "dashboard.challengeLevel": "مستوى التحدي والألعاب",
    "dashboard.playAndEarn": "العب واكسب نقاط",
    "dashboard.upcomingLive": "حصصك المباشرة القادمة",
    "dashboard.linkedTeachers": "معلموك المرتبطون",
    "dashboard.quickActions": "روابط سريعة",
    "dashboard.achievements": "إنجازاتك",
    "dashboard.games": "الألعاب",
    "dashboard.privateSession": "حصة خاصة",

    // Auth
    "auth.loginTitle": "تسجيل الدخول",
    "auth.loginSubtitle": "مرحباً بعودتك! سجّل الدخول لمتابعة التعلم",
    "auth.email": "البريد الإلكتروني",
    "auth.password": "كلمة المرور",
    "auth.loginButton": "دخول",
    "auth.noAccount": "ليس لديك حساب؟",
    "auth.createAccount": "أنشئ حساباً جديداً",
  },
  en: {
    // Brand & Common
    "brand.name": "Ma3loom",
    "brand.subtitle": "Learning Platform",
    "brand.footerSubtitle": "Complete Educational Platform",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.select": "Language",

    // Navigation & Header
    "nav.home": "Home",
    "nav.courses": "Courses",
    "nav.privateLessons": "Private Lessons",
    "nav.blog": "Blog",
    "nav.contact": "Contact Us",
    "nav.more": "More",
    "nav.play": "Educational Games",
    "nav.books": "Books",
    "nav.teachWithUs": "Teach With Us",
    "nav.quizzes": "Quizzes",
    "nav.login": "Log In",
    "nav.signup": "Free Account",
    "nav.enter": "Log In",
    "nav.newAccount": "Sign Up",
    "nav.dashboard": "Dashboard",
    "nav.myCourses": "My Courses",
    "nav.myResults": "My Results",
    "nav.certificates": "Certificates",
    "nav.profile": "My Profile",
    "nav.admin": "Admin Panel",
    "nav.teacher": "Teacher Panel",
    "nav.logout": "Log Out",
    "nav.cart": "Shopping Cart",
    "nav.menu": "Menu",

    // Install App
    "install.full": "Install Mobile App",
    "install.compact": "Install App",
    "install.short": "Install",
    "install.success": "Ma3loom app installed successfully!",

    // Footer
    "footer.description": "Empowering students with modern interactive learning through specialized courses, live sessions, and fun educational games.",
    "footer.followUs": "Follow us on",
    "footer.quickLinks": "Quick Links",
    "footer.explore": "Explore Platform",
    "footer.contactUs": "Contact Us",
    "footer.categories": "Categories",
    "footer.ebooks": "E-Books",
    "footer.interactiveQuizzes": "Interactive Quizzes",
    "footer.about": "About Ma3loom",
    "footer.privacy": "Privacy Policy",
    "footer.terms": "Terms & Conditions",
    "footer.refund": "Refund Policy",

    // Home Page
    "home.badge": "Ma3loom — Learn Without Limits",
    "home.heroTitle": "Learn Without Limits",
    "home.heroHighlight": "With Ma3loom",
    "home.heroSubtitle": "A complete educational platform for school and university students. Courses across all subjects with interactive quizzes and verified certificates.",
    "home.browseCourses": "Browse Courses",
    "home.startFree": "Sign Up Free",
    "home.myDashboard": "My Dashboard",
    "home.statStudents": "Registered Students",
    "home.statCourses": "Available Courses",
    "home.statLessons": "Video Lessons",
    "home.liveBadge": "Live",
    "home.liveTitle": "Upcoming Live Sessions",
    "home.liveSubtitle": "Reserve your seat now and join on time",
    "home.liveViewAll": "View All Sessions",
    "home.bookNow": "Book Now",
    "home.minute": "min",
    "home.featuresBadge": "✨ Platform Features",
    "home.whyPrefix": "Why",
    "home.whySuffix": "?",
    "home.featuresSubtitle": "We offer a complete learning experience combining high-quality content with modern technology",
    "home.feat1Title": "Educational Videos",
    "home.feat1Desc": "High-quality video content available to watch anytime",
    "home.feat2Title": "Interactive Quizzes",
    "home.feat2Desc": "Assess your level after each lesson and get instant results",
    "home.feat3Title": "Completion Certificates",
    "home.feat3Desc": "Earn a verified certificate after successfully completing each course",
    "home.feat4Title": "Learning Community",
    "home.feat4Desc": "Connect with teachers and students and join discussions",
    "home.feat5Title": "Mobile Friendly",
    "home.feat5Desc": "Learn from any device — desktop, tablet, or smartphone",
    "home.feat6Title": "Structured Content",
    "home.feat6Desc": "Carefully ordered lessons from beginner to advanced",
    "home.coursesBadge": "📚 Courses",
    "home.featuredCourses": "Latest Courses",
    "home.featuredSubtitle": "Choose from the best available courses",
    "home.viewAll": "View All",
    "home.viewAllCourses": "View All Courses",
    "home.noCourses": "No published courses yet. Start by adding a course from the admin panel.",
    "home.blogBadge": "📖 Blog",
    "home.latestPosts": "Latest Articles",
    "home.blogSubtitle": "Read the latest study tips and educational articles",
    "home.allPosts": "All Articles",
    "home.readMore": "Read More",
    "home.ctaBadge": "Join thousands of students",
    "home.ctaTitle": "Start Your Learning Journey Today",
    "home.ctaSubtitle": "Sign up for free and start learning immediately. No credit card required.",
    "home.ctaButton": "Sign Up Free Now",

    // Course Card
    "card.enrolled": "Enrolled",
    "card.enterCourse": "Go to Course",
    "card.startLearning": "Start Learning",
    "card.subscribe": "Enroll",
    "card.rating": "reviews",

    // Courses Page
    "courses.title": "All Courses",
    "courses.subtitle": "Discover carefully crafted courses to master skills and build your future",
    "courses.searchPlaceholder": "Search for a course or instructor...",
    "courses.noResults": "No courses match your search",
    "courses.free": "Free",
    "courses.lesson": "lesson",
    "courses.lessons": "lessons",
    "courses.enrollNow": "Enroll Now",

    // Dashboard
    "dashboard.greetingMorning": "Good morning",
    "dashboard.greetingEvening": "Good evening",
    "dashboard.resumeLearning": "Resume Learning",
    "dashboard.streakDays": "Day Streak",
    "dashboard.myCourses": "My Courses",
    "dashboard.completedCourses": "Completed",
    "dashboard.certificates": "Certificates",
    "dashboard.learningTime": "Learning Time",
    "dashboard.scheduledSessions": "Scheduled Live Sessions",
    "dashboard.joinSession": "Join Session",
    "dashboard.continueLearning": "Continue Learning",
    "dashboard.startNewCourses": "Start Your New Courses",
    "dashboard.privateBookings": "My Private Lessons",
    "dashboard.recommended": "Recommended for You",
    "dashboard.challengeLevel": "Challenge & Games Level",
    "dashboard.playAndEarn": "Play & Earn Points",
    "dashboard.upcomingLive": "Upcoming Live Sessions",
    "dashboard.linkedTeachers": "Your Linked Teachers",
    "dashboard.quickActions": "Quick Links",
    "dashboard.achievements": "Your Achievements",
    "dashboard.games": "Games",
    "dashboard.privateSession": "Private Lesson",

    // Auth
    "auth.loginTitle": "Log In",
    "auth.loginSubtitle": "Welcome back! Log in to continue learning",
    "auth.email": "Email Address",
    "auth.password": "Password",
    "auth.loginButton": "Log In",
    "auth.noAccount": "Don't have an account?",
    "auth.createAccount": "Create a new account",
  },
  fr: {
    // Brand & Common
    "brand.name": "Ma3loom",
    "brand.subtitle": "Plateforme Éducative",
    "brand.footerSubtitle": "Plateforme Éducative Complète",
    "lang.ar": "العربية",
    "lang.en": "English",
    "lang.fr": "Français",
    "lang.select": "Langue",

    // Navigation & Header
    "nav.home": "Accueil",
    "nav.courses": "Cours",
    "nav.privateLessons": "Cours Particuliers",
    "nav.blog": "Blog",
    "nav.contact": "Contact",
    "nav.more": "Plus",
    "nav.play": "Jeux Éducatifs",
    "nav.books": "Livres",
    "nav.teachWithUs": "Devenir Enseignant",
    "nav.quizzes": "Quiz",
    "nav.login": "Connexion",
    "nav.signup": "Compte Gratuit",
    "nav.enter": "Connexion",
    "nav.newAccount": "S'inscrire",
    "nav.dashboard": "Tableau de bord",
    "nav.myCourses": "Mes Cours",
    "nav.myResults": "Mes Résultats",
    "nav.certificates": "Certificats",
    "nav.profile": "Mon Profil",
    "nav.admin": "Administration",
    "nav.teacher": "Espace Enseignant",
    "nav.logout": "Déconnexion",
    "nav.cart": "Panier",
    "nav.menu": "Menu",

    // Install App
    "install.full": "Installer l'application mobile",
    "install.compact": "Installer l'app",
    "install.short": "Installer",
    "install.success": "Application Ma3loom installée avec succès !",

    // Footer
    "footer.description": "Nous aidons les étudiants à apprendre de manière moderne et interactive grâce à des cours spécialisés, des séances en direct et des jeux éducatifs.",
    "footer.followUs": "Suivez-nous sur",
    "footer.quickLinks": "Liens rapides",
    "footer.explore": "Explorer la plateforme",
    "footer.contactUs": "Contactez-nous",
    "footer.categories": "Catégories",
    "footer.ebooks": "Livres numériques",
    "footer.interactiveQuizzes": "Quiz interactifs",
    "footer.about": "À propos de Ma3loom",
    "footer.privacy": "Politique de confidentialité",
    "footer.terms": "Conditions générales",
    "footer.refund": "Politique de remboursement",

    // Home Page
    "home.badge": "Ma3loom — Apprenez sans limites",
    "home.heroTitle": "Apprenez sans limites",
    "home.heroHighlight": "Avec Ma3loom",
    "home.heroSubtitle": "Une plateforme éducative complète pour les élèves et étudiants. Des cours dans toutes les disciplines avec quiz interactifs et certificats vérifiés.",
    "home.browseCourses": "Parcourir les cours",
    "home.startFree": "Inscription gratuite",
    "home.myDashboard": "Mon tableau de bord",
    "home.statStudents": "Étudiants inscrits",
    "home.statCourses": "Cours disponibles",
    "home.statLessons": "Leçons vidéo",
    "home.liveBadge": "En direct",
    "home.liveTitle": "Prochaines séances en direct",
    "home.liveSubtitle": "Réservez votre place dès maintenant",
    "home.liveViewAll": "Voir toutes les séances",
    "home.bookNow": "Réserver",
    "home.minute": "min",
    "home.featuresBadge": "✨ Fonctionnalités",
    "home.whyPrefix": "Pourquoi",
    "home.whySuffix": " ?",
    "home.featuresSubtitle": "Une expérience d'apprentissage complète alliant contenu de qualité et technologie moderne",
    "home.feat1Title": "Vidéos éducatives",
    "home.feat1Desc": "Contenu vidéo haute qualité accessible à tout moment",
    "home.feat2Title": "Quiz interactifs",
    "home.feat2Desc": "Évaluez votre niveau après chaque leçon avec des résultats immédiats",
    "home.feat3Title": "Certificats de réussite",
    "home.feat3Desc": "Obtenez un certificat vérifié après chaque cours terminé",
    "home.feat4Title": "Communauté éducative",
    "home.feat4Desc": "Échangez avec les enseignants et les étudiants",
    "home.feat5Title": "Adapté au mobile",
    "home.feat5Desc": "Apprenez depuis n'importe quel appareil : PC, tablette ou mobile",
    "home.feat6Title": "Contenu progressif",
    "home.feat6Desc": "Leçons organisées du plus simple au plus avancé",
    "home.coursesBadge": "📚 Cours",
    "home.featuredCourses": "Derniers cours",
    "home.featuredSubtitle": "Choisissez parmi les meilleurs cours disponibles",
    "home.viewAll": "Voir tout",
    "home.viewAllCourses": "Voir tous les cours",
    "home.noCourses": "Aucun cours publié pour le moment.",
    "home.blogBadge": "📖 Blog",
    "home.latestPosts": "Derniers articles",
    "home.blogSubtitle": "Découvrez nos derniers conseils et articles éducatifs",
    "home.allPosts": "Tous les articles",
    "home.readMore": "Lire la suite",
    "home.ctaBadge": "Rejoignez des milliers d'étudiants",
    "home.ctaTitle": "Commencez votre parcours dès aujourd'hui",
    "home.ctaSubtitle": "Inscrivez-vous gratuitement et commencez immédiatement. Aucune carte requise.",
    "home.ctaButton": "S'inscrire gratuitement",

    // Course Card
    "card.enrolled": "Inscrit",
    "card.enterCourse": "Accéder au cours",
    "card.startLearning": "Commencer",
    "card.subscribe": "S'inscrire",
    "card.rating": "avis",

    // Courses Page
    "courses.title": "Tous les cours",
    "courses.subtitle": "Découvrez des cours conçus avec soin pour maîtriser de nouvelles compétences",
    "courses.searchPlaceholder": "Rechercher un cours ou un enseignant...",
    "courses.noResults": "Aucun cours ne correspond à votre recherche",
    "courses.free": "Gratuit",
    "courses.lesson": "leçon",
    "courses.lessons": "leçons",
    "courses.enrollNow": "S'inscrire",

    // Dashboard
    "dashboard.greetingMorning": "Bonjour",
    "dashboard.greetingEvening": "Bonsoir",
    "dashboard.resumeLearning": "Reprendre l'apprentissage",
    "dashboard.streakDays": "Jours consécutifs",
    "dashboard.myCourses": "Mes Cours",
    "dashboard.completedCourses": "Terminés",
    "dashboard.certificates": "Certificats",
    "dashboard.learningTime": "Temps d'étude",
    "dashboard.scheduledSessions": "Séances en direct planifiées",
    "dashboard.joinSession": "Rejoindre",
    "dashboard.continueLearning": "Continuer l'apprentissage",
    "dashboard.startNewCourses": "Commencez vos nouveaux cours",
    "dashboard.privateBookings": "Mes cours particuliers",
    "dashboard.recommended": "Recommandés pour vous",
    "dashboard.challengeLevel": "Niveau de défi et jeux",
    "dashboard.playAndEarn": "Jouer et gagner des points",
    "dashboard.upcomingLive": "Prochaines séances en direct",
    "dashboard.linkedTeachers": "Vos enseignants associés",
    "dashboard.quickActions": "Liens rapides",
    "dashboard.achievements": "Vos réalisations",
    "dashboard.games": "Jeux",
    "dashboard.privateSession": "Cours particulier",

    // Auth
    "auth.loginTitle": "Connexion",
    "auth.loginSubtitle": "Bon retour ! Connectez-vous pour continuer",
    "auth.email": "Adresse e-mail",
    "auth.password": "Mot de passe",
    "auth.loginButton": "Se connecter",
    "auth.noAccount": "Vous n'avez pas de compte ?",
    "auth.createAccount": "Créer un compte",
  },
} as const;

export type TranslationKey = keyof typeof translations.ar;

interface I18nContextValue {
  lang: Language;
  setLang: (lang: Language) => void;
  dir: "rtl" | "ltr";
  isRtl: boolean;
  t: (key: TranslationKey) => string;
}

const I18nContext = createContext<I18nContextValue | null>(null);

export function I18nProvider({ children }: { children: React.ReactNode }) {
  const [lang, setLangState] = useState<Language>("ar");

  useEffect(() => {
    if (typeof window === "undefined") return;
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved === "ar" || saved === "en" || saved === "fr") {
      setLangState(saved);
    }
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const dir = lang === "ar" ? "rtl" : "ltr";
    document.documentElement.lang = lang;
    document.documentElement.dir = dir;
  }, [lang]);

  const setLang = useCallback((nextLang: Language) => {
    setLangState(nextLang);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(STORAGE_KEY, nextLang);
    }
  }, []);

  const t = useCallback(
    (key: TranslationKey): string => {
      return translations[lang][key] ?? translations.ar[key] ?? key;
    },
    [lang],
  );

  const value = useMemo<I18nContextValue>(
    () => ({
      lang,
      setLang,
      dir: lang === "ar" ? "rtl" : "ltr",
      isRtl: lang === "ar",
      t,
    }),
    [lang, setLang, t],
  );

  return <I18nContext.Provider value={value}>{children}</I18nContext.Provider>;
}

export function useTranslation(): I18nContextValue {
  const ctx = useContext(I18nContext);
  if (!ctx) {
    return {
      lang: "ar",
      setLang: () => {},
      dir: "rtl",
      isRtl: true,
      t: (key) => translations.ar[key] ?? key,
    };
  }
  return ctx;
}
