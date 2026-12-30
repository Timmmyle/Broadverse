import type { Metadata } from "next";
import { notFound } from "next/navigation";
import Link from "next/link";
import { GAMES_SEO_LIST, getGameSeoBySlug } from "@/lib/gamesSeo";
import { isGameHidden } from "@/lib/features";
import GameLandingPageClient from "@/components/GameLandingPageClient";
import { Shield, Sparkles, User, Users } from "lucide-react";

type Props = {
  params: Promise<{ gameSlug: string }>;
};

// Generate static parameters for pre-rendering
export async function generateStaticParams() {
  return GAMES_SEO_LIST.map((game) => ({
    gameSlug: game.slug,
  }));
}

// Generate dynamic metadata for each game slug
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { gameSlug } = await params;
  const game = getGameSeoBySlug(gameSlug);
  if (!game) return {};

  const url = `https://vuiga.com/${game.slug}`;
  return {
    title: game.title,
    description: game.description,
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: game.title,
      description: game.description,
      url: url,
      type: "website",
      siteName: "Vuiga",
      images: [
        {
          url: "https://vuiga.com/logo.png",
          width: 512,
          height: 512,
          alt: game.name,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: game.title,
      description: game.description,
      images: ["https://vuiga.com/logo.png"],
    },
  };
}

export default async function GamePage({ params }: Props) {
  const { gameSlug } = await params;
  const game = getGameSeoBySlug(gameSlug);

  if (!game) {
    notFound();
  }

  // Generate structured data
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": "https://vuiga.com/#website",
        "url": "https://vuiga.com/",
        "name": "Vuiga",
        "description": "Vuiga – Board Game Online Vui Nhì Việt Nam"
      },
      {
        "@type": "WebPage",
        "@id": `https://vuiga.com/${game.slug}#webpage`,
        "url": `https://vuiga.com/${game.slug}`,
        "name": game.title,
        "isPartOf": { "@id": "https://vuiga.com/#website" },
        "description": game.description,
        "breadcrumb": { "@id": `https://vuiga.com/${game.slug}#breadcrumb` }
      },
      {
        "@type": "BreadcrumbList",
        "@id": `https://vuiga.com/${game.slug}#breadcrumb`,
        "itemListElement": [
          {
            "@type": "ListItem",
            "position": 1,
            "name": "Trang chủ",
            "item": "https://vuiga.com/"
          },
          {
            "@type": "ListItem",
            "position": 2,
            "name": "Game",
            "item": "https://vuiga.com/"
          },
          {
            "@type": "ListItem",
            "position": 3,
            "name": game.name,
            "item": `https://vuiga.com/${game.slug}`
          }
        ]
      },
      ...(game.faqs.length > 0 ? [
        {
          "@type": "FAQPage",
          "@id": `https://vuiga.com/${game.slug}#faq`,
          "mainEntity": game.faqs.map((faq) => ({
            "@type": "Question",
            "name": faq.q,
            "acceptedAnswer": {
              "@type": "Answer",
              "text": faq.a
            }
          }))
        }
      ] : [])
    ]
  };

  // Filter out the current game for internal linking
  const otherGames = GAMES_SEO_LIST.filter((g) => g.slug !== game.slug && !isGameHidden(g.gameType));

  return (
    <>
      {/* Schema Script Injection */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />

      <div className="min-h-screen bg-[#141412] text-[#F3E5AB] relative overflow-y-auto selection:bg-[#D4AF37] selection:text-black pb-16">
        {/* Background neon grid effect */}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#1c1c18_1px,transparent_1px),linear-gradient(to_bottom,#1c1c18_1px,transparent_1px)] bg-[size:4rem_4rem] opacity-5 pointer-events-none"></div>

        {/* Global site header */}
        <header className="border-b border-[#D4AF37]/15 py-4 px-6 md:px-12 flex justify-between items-center relative z-20 bg-[#141412]/80 backdrop-blur-md sticky top-0">
          <Link href="/" className="flex items-center gap-3 group">
            <div className="w-9 h-9 rounded-lg overflow-hidden bg-[#1C1C18] border border-[#D4AF37]/20 flex items-center justify-center shadow-lg shadow-[#D4AF37]/10 group-hover:border-[#D4AF37]/55 transition-all">
              <img src="/logo.png" className="w-full h-full object-cover" alt="Vuiga" />
            </div>
            <div>
              <h2 className="text-xl font-bold uppercase tracking-wider text-white">Vuiga</h2>
              <p className="text-[10px] text-[#FF9F0A] tracking-widest uppercase">Mạng Chơi Cờ Online</p>
            </div>
          </Link>
          <div>
            <Link href="/?play=true" className="pixel-btn pixel-btn-yellow text-xs px-4 py-2 font-bold transition">
              Vào Sảnh Chính
            </Link>
          </div>
        </header>

        <main className="max-w-7xl mx-auto px-6 md:px-12 pt-8 relative z-10">
          {/* Breadcrumbs */}
          <nav className="mb-6 flex items-center gap-2 text-xs text-[#F3E5AB]/50 font-medium">
            <Link href="/" className="hover:text-[#D4AF37] transition">Trang chủ</Link>
            <span>→</span>
            <span className="text-[#F3E5AB]/40">Game</span>
            <span>→</span>
            <span className="text-[#D4AF37] font-semibold">{game.name}</span>
          </nav>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left/Middle: Extensive SEO Landing Content */}
            <div className="lg:col-span-7 space-y-8">
              {/* Hero Banner Section */}
              <div className="space-y-4">
                <div className="inline-flex items-center gap-2 bg-[#1C1C18] border border-[#D4AF37]/20 px-3 py-1 rounded-full text-xs text-[#FF9F0A]">
                  <Sparkles className="w-3.5 h-3.5 animate-pulse" />
                  <span>{game.tagline}</span>
                </div>
                <h1 className="text-4xl md:text-5xl font-extrabold tracking-tight text-white leading-tight">
                  {game.name} <span className="text-[#D4AF37]">Online</span>
                </h1>
                <p className="text-[#F3E5AB]/85 text-base md:text-lg leading-relaxed pt-2">
                  {game.intro}
                </p>
              </div>

              {/* Game specifics info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-lg bg-[#1C1C18]/60 border border-[#D4AF37]/10 flex gap-3 items-center">
                  <div className="w-10 h-10 rounded bg-[#D4AF37]/10 border border-[#D4AF37]/20 flex items-center justify-center text-[#D4AF37]">
                    <Users className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs text-[#F3E5AB]/50 uppercase font-semibold">Số người chơi</h3>
                    <p className="text-sm font-bold text-white">{game.playerCount}</p>
                  </div>
                </div>
                <div className="p-4 rounded-lg bg-[#1C1C18]/60 border border-[#D4AF37]/10 flex gap-3 items-center">
                  <div className="w-10 h-10 rounded bg-[#FF9F0A]/10 border border-[#FF9F0A]/20 flex items-center justify-center text-[#FF9F0A]">
                    <Shield className="w-5 h-5" />
                  </div>
                  <div>
                    <h3 className="text-xs text-[#F3E5AB]/50 uppercase font-semibold">Thể loại</h3>
                    <p className="text-sm font-bold text-white">Board Game Chiến Thuật</p>
                  </div>
                </div>
              </div>

              {/* Rules Section */}
              <div className="space-y-4 pt-2">
                <h2 className="text-2xl font-bold text-white border-b border-[#D4AF37]/15 pb-2">
                  Luật Chơi {game.name} Cơ Bản
                </h2>
                <ul className="space-y-3">
                  {game.rules.map((rule, idx) => (
                    <li key={idx} className="flex gap-3 text-sm text-[#F3E5AB]/80 leading-relaxed">
                      <span className="text-[#D4AF37] font-bold min-w-[20px]">{idx + 1}.</span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Roles Section (If applicable) */}
              {game.roles && game.roles.length > 0 && (
                <div className="space-y-4 pt-2">
                  <h2 className="text-2xl font-bold text-white border-b border-[#D4AF37]/15 pb-2">
                    Các Vai Trò Trọng Yếu Trong {game.name}
                  </h2>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {game.roles.map((role, idx) => (
                      <div key={idx} className="p-4 rounded-lg bg-[#1C1C18] border border-[#D4AF37]/10 space-y-1">
                        <h3 className="font-bold text-[#FF9F0A] text-sm">{role.name}</h3>
                        <p className="text-xs text-[#F3E5AB]/70 leading-relaxed">{role.description}</p>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* How to Play Section */}
              <div className="space-y-4 pt-2">
                <h2 className="text-2xl font-bold text-white border-b border-[#D4AF37]/15 pb-2">
                  Cách Chơi {game.name} Online Trên Vuiga
                </h2>
                <div className="space-y-3">
                  {game.howToPlay.map((step, idx) => (
                    <div key={idx} className="flex gap-4 p-4 rounded-lg bg-[#1C1C18]/40 border border-[#D4AF37]/5">
                      <div className="w-8 h-8 rounded-full bg-[#D4AF37]/10 flex items-center justify-center font-bold text-[#D4AF37] text-sm shrink-0">
                        {idx + 1}
                      </div>
                      <p className="text-sm text-[#F3E5AB]/80 self-center leading-relaxed">{step}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* FAQs Section */}
              {game.faqs.length > 0 && (
                <div className="space-y-4 pt-2">
                  <h2 className="text-2xl font-bold text-white border-b border-[#D4AF37]/15 pb-2">
                    Câu Hỏi Thường Gặp (FAQ)
                  </h2>
                  <div className="space-y-4">
                    {game.faqs.map((faq, idx) => (
                      <div key={idx} className="space-y-2">
                        <h3 className="font-bold text-white text-base flex gap-2">
                          <span className="text-[#D4AF37]">Q:</span>
                          <span>{faq.q}</span>
                        </h3>
                        <div className="pl-6 border-l-2 border-[#D4AF37]/20 text-sm text-[#F3E5AB]/75 leading-relaxed">
                          {faq.a}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Right Column: CTA Play Box (loaded client side dynamically) & Internal Links */}
            <div className="lg:col-span-5 lg:sticky lg:top-24 space-y-6">
              {/* Client Wrapper to trigger gameplay */}
              <GameLandingPageClient
                gameType={game.gameType}
                gameName={game.name}
                emoji={game.emoji}
              />

              {/* Internal Linking Panel */}
              <div className="pixel-box p-6 bg-[#1C1C18]/40 border border-[#D4AF37]/10">
                <h3 className="text-sm font-bold uppercase tracking-wider text-[#FF9F0A] mb-4">
                  Các Board Game Khác Trên Vuiga
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  {otherGames.map((g) => (
                    <Link
                      key={g.slug}
                      href={`/${g.slug}`}
                      className="p-3 rounded bg-[#141412] border border-[#D4AF37]/10 text-xs font-semibold hover:border-[#D4AF37]/40 text-[#F3E5AB]/80 hover:text-white transition text-center flex items-center justify-center gap-1.5"
                    >
                      <span>{g.emoji}</span>
                      <span>{g.anchorText}</span>
                    </Link>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </main>
      </div>
    </>
  );
}
