"use client";

import Link from "next/link";
import Image from "next/image";
import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Clock3,
  Fuel,
  Leaf,
  LogIn,
  MapPin,
  MapPinned,
  Route,
  UserPlus,
} from "lucide-react";

import { GuestModeNotice } from "@/components/route/GuestModeNotice";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { writeGuestMode } from "@/lib/guest/store";

const mapLabels = [
  { label: "Jl. Anggrek", className: "left-[13%] top-[27%] -rotate-[31deg]" },
  { label: "Kawasan Utama", className: "left-[31%] top-[45%] rotate-[8deg]" },
  { label: "Taman Kota", className: "right-[11%] top-[18%]" },
  { label: "Jl. Melati", className: "left-[48%] top-[67%] -rotate-[21deg]" },
  { label: "Sungai Cendana", className: "left-[4%] top-[57%] -rotate-[74deg] text-[#48869a]" },
];

const mapRouteStops = [
  { label: "", className: "left-[8%] top-[88%]", kind: "start" },
  { label: "1", className: "left-[35%] top-[68%]", kind: "stop" },
  { label: "2", className: "left-[83%] top-[54%]", kind: "stop" },
  { label: "3", className: "left-[73%] top-[31%]", kind: "stop" },
  { label: "", className: "left-[57%] top-[16%]", kind: "end" },
];

function RoutePreview() {
  return (
    <section
      aria-label="Contoh rute kunjungan optimal"
      className="relative rounded-[32px] border border-white/80 bg-white/80 p-3 shadow-[0_28px_70px_-34px_rgba(0,106,53,0.38)] ring-1 ring-primary/5 backdrop-blur-xl sm:p-4 lg:flex lg:h-full lg:flex-col"
    >
      <div className="relative h-64 overflow-hidden rounded-[20px] bg-[#eff5ed] sm:h-[380px] lg:h-auto lg:min-h-0 lg:flex-1">
        <Image src="/images/route-map-hero.png" alt="Ilustrasi peta kota untuk rute kunjungan" fill priority sizes="(min-width: 1024px) 330px, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-[linear-gradient(180deg,rgba(248,252,248,0.05),rgba(0,106,53,0.08))]" />
        <div className="absolute left-4 top-4 rounded-xl border border-white/80 bg-white/85 px-3 py-2 shadow-[0_8px_24px_-14px_rgba(23,29,24,.35)] backdrop-blur-md">
          <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-primary">Rute Optimal</p>
          <p className="mt-0.5 text-xs font-medium text-foreground/60">Peta rute kunjungan</p>
        </div>
        {mapLabels.map((mapLabel) => (
          <span
            key={mapLabel.label}
            className={`absolute text-[10px] font-semibold tracking-[0.02em] text-[#58705b] opacity-80 [text-shadow:0_1px_2px_rgba(255,255,255,.95)] ${mapLabel.className}`}
          >
            {mapLabel.label}
          </span>
        ))}
        <svg aria-hidden="true" className="absolute inset-0 z-10 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
          <polyline points="8,88 16,81 26,78 35,68 50,75 61,64 83,54 80,43 73,31 58,27 57,16" fill="none" stroke="rgba(255,255,255,.82)" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
          <polyline points="8,88 16,81 26,78 35,68 50,75 61,64 83,54 80,43 73,31 58,27 57,16" fill="none" stroke="#176744" strokeWidth="1.25" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
        {mapRouteStops.map((stop, index) => (
          <span key={`${stop.kind}-${index}`} className={`absolute z-20 flex h-8 w-8 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-[2px] border-white bg-primary text-xs font-bold text-white shadow-[0_4px_10px_rgba(0,65,45,.32)] ${stop.className}`}>
            {stop.kind === "start" ? <MapPin className="h-4 w-4 fill-primary text-white" aria-hidden /> : stop.kind === "end" ? <Check className="h-4 w-4" aria-hidden /> : stop.label}
          </span>
        ))}
      </div>

      <div className="mt-3 grid shrink-0 grid-cols-3 divide-x divide-[#becabd]/80 rounded-2xl border border-[#dfe8df] bg-white/75 px-1 py-2.5 shadow-[inset_0_1px_0_rgba(255,255,255,.8)] backdrop-blur-sm sm:mt-4">
        <RouteMetric icon={<Route />} label="Jarak Total" value="12,6 km" />
        <RouteMetric icon={<Clock3 />} label="Estimasi Waktu" value="45 mnt" />
        <RouteMetric icon={<Fuel />} label="Estimasi BBM" value="Rp 24.000" />
      </div>
      <div className="absolute -right-28 top-[32%] hidden w-40 items-center gap-2 rounded-2xl border border-[#f3d58b]/80 bg-[#fffdf7]/90 p-3 shadow-[0_16px_36px_-18px_rgba(104,82,20,.38)] backdrop-blur-md xl:flex">
        <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#fff1c9] text-[#d49d12]"><Leaf className="h-4 w-4" aria-hidden /></span>
        <span><strong className="block text-[11px] text-primary">Rute lebih efisien</strong><span className="mt-0.5 block text-xs font-semibold text-primary">↓ −18% <span className="font-medium text-foreground/55">jarak</span></span></span>
      </div>
    </section>
  );
}

function RouteMetric({ icon, label, value }: { icon: React.ReactNode; label: string; value: string }) {
  return (
    <div className="flex min-w-0 items-center gap-1.5 px-1.5 py-1">
      <span className="flex h-8 w-8 shrink-0 items-center justify-center text-primary">
        {icon}
      </span>
      <span className="min-w-0">
        <span className="block whitespace-nowrap text-[8px] font-medium leading-3 text-foreground/55">{label}</span>
        <strong className="block whitespace-nowrap text-[13px] leading-4 text-primary">{value}</strong>
      </span>
    </div>
  );
}

function NetworkMotif({ className, points }: { className: string; points: ReadonlyArray<readonly [number, number]> }) {
  const coordinates = points.map(([x, y]) => `${x},${y}`).join(" ");

  return (
    <div className={className}>
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 100 100" preserveAspectRatio="none">
        <polyline points={coordinates} fill="none" stroke="rgba(0,106,53,.17)" strokeWidth="1.1" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {points.map(([x, y], index) => (
        <span key={`${x}-${y}-${index}`} className="absolute h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-[3px] border-white/95 bg-[#b8dac6] shadow-[0_3px_9px_rgba(0,70,40,.14)]" style={{ left: `${x}%`, top: `${y}%` }} />
      ))}
    </div>
  );
}

function LeafMotif({ className }: { className: string }) {
  return (
    <div className={className}>
      <span className="absolute bottom-0 left-1/2 h-44 w-[1.5px] origin-bottom -rotate-[5deg] bg-gradient-to-t from-primary/30 via-primary/22 to-transparent" />
      <span className="absolute bottom-3 left-[49%] h-14 w-7 origin-bottom-left rotate-[42deg] rounded-[90%_10%_90%_10%] border border-white/70 bg-[#c9dfcb]/95 shadow-[0_10px_24px_-20px_rgba(0,106,53,.45)]" />
      <span className="absolute bottom-10 right-[50%] h-13 w-[26px] origin-bottom-right -rotate-[40deg] rounded-[10%_90%_10%_90%] border border-white/65 bg-[#dcebd9]" />
      <span className="absolute bottom-[72px] left-[48%] h-12 w-6 origin-bottom-left rotate-[37deg] rounded-[90%_10%_90%_10%] border border-white/65 bg-[#cfe3d1]/95" />
      <span className="absolute bottom-[101px] right-[51%] h-11 w-[22px] origin-bottom-right -rotate-[34deg] rounded-[10%_90%_10%_90%] border border-white/60 bg-[#e2eedf]" />
      <span className="absolute bottom-[130px] left-[47%] h-10 w-5 origin-bottom-left rotate-[31deg] rounded-[90%_10%_90%_10%] bg-[#d2e5d3]" />
      <span className="absolute bottom-[154px] right-[52%] h-8 w-4 origin-bottom-right -rotate-[26deg] rounded-[10%_90%_10%_90%] bg-[#e8f1e5]" />
    </div>
  );
}

function FuturisticBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
      <NetworkMotif className="absolute left-[.5%] top-[11%] hidden h-[310px] w-[265px] opacity-72 lg:block" points={[[7, 8], [42, 25], [22, 48], [61, 42], [78, 68], [94, 91]]} />
      <NetworkMotif className="absolute right-[.2%] top-[7%] hidden h-[275px] w-[215px] opacity-66 lg:block" points={[[94, 5], [57, 18], [78, 39], [38, 54], [56, 76], [24, 96]]} />
      <NetworkMotif className="absolute bottom-[2%] left-[37%] hidden h-[105px] w-[215px] opacity-30 lg:block" points={[[5, 28], [27, 72], [52, 36], [73, 78], [96, 31]]} />
      <LeafMotif className="absolute -bottom-12 -left-12 h-56 w-40 -rotate-[7deg] opacity-55 lg:-bottom-5 lg:-left-4 lg:opacity-95" />
      <LeafMotif className="absolute -bottom-12 -right-12 h-56 w-40 rotate-[8deg] opacity-55 lg:-bottom-5 lg:-right-3 lg:opacity-92" />
    </div>
  );
}

export default function WelcomePage() {
  const router = useRouter();
  const [showGuestNotice, setShowGuestNotice] = useState(false);

  const handleGuestAccept = () => {
    writeGuestMode("guest");
    setShowGuestNotice(false);
    router.push("/beranda");
  };

  return (
    <main className="relative min-h-dvh overflow-x-clip bg-[linear-gradient(145deg,#fbfcfb_0%,#f7faf8_48%,#f1f8f3_100%)] text-foreground lg:flex lg:items-center lg:py-8">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_78%_30%,rgba(120,219,148,.16),transparent_32%),radial-gradient(circle_at_18%_22%,rgba(255,255,255,.98),transparent_30%),radial-gradient(circle_at_46%_108%,rgba(206,232,212,.28),transparent_38%)]" />
      <FuturisticBackground />
      <div className="relative mx-auto flex w-full max-w-md flex-col items-center px-5 py-8 sm:px-8 sm:py-10 lg:grid lg:max-w-[1320px] lg:grid-cols-[minmax(460px,560px)_minmax(360px,480px)] lg:items-stretch lg:justify-center lg:gap-x-[clamp(64px,6vw,112px)] lg:px-[clamp(28px,3.5vw,48px)] lg:py-0">
        <section className="mx-auto flex w-full flex-col justify-center px-0 py-6 sm:py-8 lg:h-[clamp(600px,76dvh,640px)] lg:max-w-[560px] lg:items-center lg:px-[clamp(32px,3.5vw,48px)]">
          <div className="mb-8 flex max-w-full flex-col items-center text-center">
            <div className="mb-6 flex h-16 w-16 items-center justify-center rounded-3xl bg-[linear-gradient(145deg,#008244,#006a35_58%,#00572c)] text-primary-foreground shadow-[0_18px_38px_-16px_rgba(0,106,53,0.58)] ring-1 ring-white/50 lg:h-20 lg:w-20">
              <MapPinned className="h-10 w-10" aria-hidden />
            </div>
            <h1 className="text-2xl font-bold leading-8 tracking-[-0.6px] text-primary">RuteKunjungan</h1>
            <p className="mt-2 max-w-sm text-center text-sm leading-5 text-[#3f4940]">Optimasi rute kunjungan untuk UMKM Home Service</p>
          </div>

          <div className="mb-7 w-full rounded-2xl border border-white/70 bg-[linear-gradient(135deg,rgba(240,245,237,.96),rgba(248,250,249,.82))] p-4 shadow-[0_14px_34px_-28px_rgba(0,106,53,.5)] backdrop-blur-sm lg:flex lg:min-h-[114px] lg:items-center lg:rounded-[16px] lg:p-5">
            <div className="flex items-start gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-white/80 bg-primary/10 text-primary shadow-sm lg:h-10 lg:w-10"><MapPin className="h-5 w-5" aria-hidden /></span>
              <div>
                <h2 className="text-lg font-semibold leading-6 text-[#171d18]">Rute kunjungan optimal</h2>
                <p className="mt-1 text-sm leading-5 text-[#3f4940]">Tentukan titik awal, pilih pelanggan, dan dapatkan urutan kunjungan terdekat dengan estimasi jarak, waktu, dan biaya bahan bakar.</p>
              </div>
            </div>
          </div>

          <div className="flex w-full flex-col gap-3">
            <Button variant="outline" className="h-11 rounded-xl border-primary/80 bg-white/70 text-base font-semibold leading-6 text-primary shadow-[0_8px_22px_-18px_rgba(0,106,53,.5)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-white hover:shadow-[0_12px_26px_-16px_rgba(0,106,53,.4)] lg:h-[44px]" asChild><Link href="/login"><LogIn aria-hidden />Masuk</Link></Button>
            <Button variant="outline" className="h-11 rounded-xl border-primary/80 bg-white/70 text-base font-semibold leading-6 text-primary shadow-[0_8px_22px_-18px_rgba(0,106,53,.5)] backdrop-blur-sm transition-all hover:-translate-y-0.5 hover:border-primary hover:bg-white hover:shadow-[0_12px_26px_-16px_rgba(0,106,53,.4)] lg:h-[44px]" asChild><Link href="/register"><UserPlus aria-hidden />Daftar Akun Baru</Link></Button>
            <div className="my-2 flex w-full items-center gap-4"><Separator className="flex-1 bg-[#becabd]" /><span className="shrink-0 text-xs font-semibold leading-4 tracking-[0.6px] text-[#8e938f]">atau</span><Separator className="flex-1 bg-[#becabd]" /></div>
            <Button className="h-11 rounded-xl bg-[linear-gradient(100deg,#006a35,#008244)] text-base font-semibold leading-6 shadow-[0_12px_26px_-14px_rgba(0,106,53,.65)] transition-all hover:-translate-y-0.5 hover:brightness-105 hover:shadow-[0_16px_30px_-14px_rgba(0,106,53,.58)] lg:h-[46px]" onClick={() => setShowGuestNotice(true)}>Gunakan sebagai Tamu <ArrowRight aria-hidden /></Button>
          </div>
          <p className="mt-6 text-center text-xs leading-4 text-[#8e938f] lg:whitespace-nowrap">Dengan melanjutkan, Anda menyetujui ketentuan penggunaan aplikasi.</p>
        </section>

        <div className="mx-auto hidden w-full lg:block lg:h-[clamp(600px,76dvh,640px)] lg:max-w-[480px]"><RoutePreview /></div>
      </div>

      <GuestModeNotice open={showGuestNotice} onAccept={handleGuestAccept} onCancel={() => setShowGuestNotice(false)} />
    </main>
  );
}
