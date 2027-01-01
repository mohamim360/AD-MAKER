import {
  Download,
  Heart,
  House,
  ImageIcon,
  LogOut,
  Mail,
  Package,
  Pencil,
  Plus,
  SlidersHorizontal,
  Trash2,
  Upload,
  Zap,
} from "lucide-react";
import { ActionCard } from "@/components/ui/action-card";
import { Barcode } from "@/components/ui/barcode";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { ChoicePill } from "@/components/ui/choice-pill";
import { Divider } from "@/components/ui/divider";
import { Frame } from "@/components/ui/frame";
import { Glow } from "@/components/ui/glow";
import { Header } from "@/components/ui/header";
import { IconButton } from "@/components/ui/icon-button";
import { SparklesSolid } from "@/components/ui/icons";
import { ImageTile } from "@/components/ui/image-tile";
import { Input } from "@/components/ui/input";
import { NavItem } from "@/components/ui/nav-item";
import { Panel } from "@/components/ui/panel";
import { PasswordInput } from "@/components/ui/password-input";
import { Pill } from "@/components/ui/pill";
import { Swatch } from "@/components/ui/swatch";
import avatar from "../_photos/avatar.png";
import lily from "../_photos/lily.png";
import perfume from "../_photos/perfume.png";
import portrait from "../_photos/portrait.png";
import silk from "../_photos/silk.png";

export const sampleUser = { name: "Ada Muse", photo: avatar };
export const sampleAccount = { plan: "pro", left: 187 } as const;
export const sampleHrefs = { studio: "#studio", pricing: "#pricing" };

const heroLinks = [
  { label: "Components", href: "#components" },
  { label: "Tokens", href: "#tokens" },
  { label: "Patterns", href: "#patterns" },
  { label: "Guidelines", href: "#guidelines" },
];

const palette = [
  { name: "Cream", hex: "#FAF6ED", color: "bg-cream", outlined: true },
  { name: "Ink", hex: "#0B0F1A", color: "bg-ink" },
  { name: "Mint", hex: "#CDEFE4", color: "bg-mint" },
  { name: "Teal", hex: "#6ECFC0", color: "bg-teal" },
  { name: "Yellow", hex: "#FFD45C", color: "bg-yellow" },
];

/** The image draws the squares larger than their labels. */
const spacing = [
  { label: 8, drawn: "size-4.5 rounded-check" },
  { label: 16, drawn: "size-7 rounded-check" },
  { label: 24, drawn: "size-9.75 rounded-corner" },
  { label: 32, drawn: "size-13 rounded-corner" },
  { label: 48, drawn: "size-18.75 rounded-corner" },
];

function Hero() {
  return (
    <Frame className="mt-6 px-6 py-8 lg:h-65.5 lg:p-0">
      <svg
        aria-hidden
        className="absolute -top-6 left-0 hidden h-80 w-96 fill-none stroke-line-soft lg:block"
      >
        <circle cx="171" cy="152" r="143" />
        <path d="M64 296L362 0" />
      </svg>
      <Glow className="absolute top-10 right-0 lg:top-32 lg:right-auto lg:-left-9.5" />
      <Glow className="absolute top-22 left-111 max-lg:hidden" />

      <div className="relative lg:absolute lg:top-8 lg:left-28.5">
        <h1 className="font-display text-h1 uppercase lg:text-display">
          Design
          <br />
          system
        </h1>
        <p className="mt-2 font-display text-pill uppercase lg:text-eyebrow">
          The visual language of AdMaker
        </p>
      </div>

      <ImageTile
        src={portrait}
        alt="Portrait of a woman wearing a clear visor"
        loading="eager"
        className="mt-8 aspect-[446/247] w-full rounded-header lg:absolute lg:top-1.75 lg:left-[48.9%] lg:mt-0 lg:w-[32%]"
      />

      <nav
        aria-label="Design system"
        className="mt-8 lg:absolute lg:top-14 lg:left-[85.6%] lg:mt-0"
      >
        <ul className="font-display text-tab font-normal tracking-normal uppercase max-lg:grid max-lg:grid-cols-2 lg:space-y-2.25">
          {heroLinks.map((link) => (
            <li key={link.label}>
              <a
                href={link.href}
                className="focus-ring inline-flex items-center rounded-check hover:underline pointer-coarse:min-h-11"
              >
                {link.label}
              </a>
            </li>
          ))}
        </ul>
        <Glow variant="underline" className="mt-5" />
      </nav>

      <div
        aria-hidden
        className="absolute top-10.5 right-2.5 flex gap-1 max-lg:hidden"
      >
        <span className="font-display text-micro text-barcode [writing-mode:vertical-rl]">
          ADMAKER 0123456789 DS01
        </span>
        <Barcode vertical />
      </div>
    </Frame>
  );
}

function ColorPalette() {
  return (
    <Panel title="Color palette" className="lg:h-52">
      <div className="mt-6.5 grid grid-cols-3 gap-x-3.5 gap-y-4 px-1 sm:grid-cols-5">
        {palette.map((color) => (
          <Swatch key={color.name} {...color} />
        ))}
      </div>
    </Panel>
  );
}

function Typography() {
  return (
    <Panel title="Typography" className="lg:h-52">
      <div className="mt-4 flex flex-col gap-5 lg:mt-4 lg:flex-row lg:gap-6">
        <p
          aria-hidden
          className="font-display text-[8.5rem] leading-28 font-bold tracking-[-0.06em] lg:mt-4.5 lg:w-38"
        >
          Aa
        </p>
        <Divider vertical className="max-lg:hidden" />
        <Divider className="lg:hidden" />
        <div className="py-1.5 lg:w-66">
          <p className="text-body tracking-tight">
            <b>Kode Mono</b> (Display)
          </p>
          <p className="text-small tracking-tight">
            Bold for headlines and key sections
          </p>
          <p className="mt-5.5 text-body tracking-tight">Inter (Body)</p>
          <p className="text-small tracking-[-0.035em] whitespace-nowrap max-lg:whitespace-normal">
            Clean, readable, and versatile for UI and content
          </p>
        </div>
        <Divider vertical className="max-lg:hidden" />
        <Divider className="lg:hidden" />
        <div className="lg:-mt-2">
          <p className="font-display text-logo whitespace-nowrap">
            H1 HEADLINE
          </p>
          <p className="text-small tracking-wide">48 / Bold</p>
          <p className="mt-1.5 font-display text-h2 leading-6 font-bold whitespace-nowrap">
            H2 SUBHEAD
          </p>
          <p className="text-small tracking-wide">24 / Semibold</p>
          <p className="mt-1.5 text-body leading-5 tracking-tight">Body Text</p>
          <p className="text-small tracking-wide">16 / Regular</p>
        </div>
      </div>
    </Panel>
  );
}

function Buttons() {
  return (
    <Panel title="Buttons" className="xl:h-52.75">
      <div className="mt-4.5 -mr-1.5 grid grid-cols-2 gap-x-3 gap-y-3 lg:gap-y-2.5">
        <Button icon={SparklesSolid}>Primary</Button>
        <Button variant="action" icon={Zap}>
          Action
        </Button>
        <Button variant="secondary">Secondary</Button>
        <Button variant="secondary" icon={Download}>
          Export
        </Button>
        <Button variant="ghost">Ghost</Button>
        <Button variant="secondary" icon={Plus}>
          Add
        </Button>
      </div>
    </Panel>
  );
}

function Pills() {
  return (
    <Panel title="Pills / Tags" className="xl:h-52.75">
      <div className="-mx-1 mt-4.5 flex justify-between gap-2">
        <Pill icon={Zap}>Pro</Pill>
        <Pill variant="sage" className="px-4.5">
          Free
        </Pill>
        <Pill variant="outline" className="px-4.5">
          New
        </Pill>
      </div>
      <div className="-mx-1 mt-5 flex justify-between gap-2">
        <Pill variant="soft" size="sm" dot>
          AI enhanced
        </Pill>
        <Pill variant="soft" size="sm" icon={Package}>
          Generated
        </Pill>
      </div>
      <fieldset className="-mx-1 mt-4 flex justify-between gap-2">
        <legend className="sr-only">Ad format</legend>
        {["1:1", "4:5", "16:9"].map((ratio) => (
          <ChoicePill
            key={ratio}
            name="sheet-ratio"
            value={ratio}
            defaultChecked={ratio === "1:1"}
            className="w-18.5"
          >
            {ratio}
          </ChoicePill>
        ))}
      </fieldset>
    </Panel>
  );
}

function FormElements() {
  return (
    <Panel title="Form elements" className="xl:h-52.75">
      <Input
        label="Email address"
        type="email"
        autoComplete="off"
        icon={Mail}
        className="-mx-1.5 mt-4.5"
      />
      <PasswordInput
        label="Password"
        autoComplete="off"
        defaultValue="password"
        className="-mx-1.5 mt-3"
      />
      <Checkbox defaultChecked className="mt-3.5 pl-1">
        Remember me
      </Checkbox>
    </Panel>
  );
}

function Cards() {
  return (
    <Panel title="Cards / Containers" className="xl:h-52.75">
      <ActionCard
        href="#generate"
        icon={ImageIcon}
        title="Generate Ad"
        text="Create product ads with AI."
        className="-mx-3 mt-5.5"
      />
    </Panel>
  );
}

function ImageStyles() {
  return (
    <Panel title="Image styles" className="xl:h-51.5">
      <div className="-mr-1.5 mt-4.5 grid grid-cols-[131fr_110fr_97fr] gap-2.5">
        <ImageTile src={perfume} alt="Perfume bottle" className="h-34" />
        <ImageTile src={lily} alt="White lily" className="h-34" />
        <ImageTile src={silk} alt="Folded silk" className="h-34" />
      </div>
    </Panel>
  );
}

function Navigation() {
  return (
    <Panel title="Navigation" className="xl:h-51.5">
      <nav aria-label="Account sample" className="mt-1.5 grid gap-1.75">
        <NavItem href="#home" icon={House} active>
          Home
        </NavItem>
        <NavItem href="#billing" icon={Zap}>
          Plan &amp; Billing
        </NavItem>
        <NavItem href="#preferences" icon={SlidersHorizontal}>
          Preferences
        </NavItem>
        <NavItem href="#sign-out" icon={LogOut}>
          Sign Out
        </NavItem>
      </nav>
    </Panel>
  );
}

function OtherElements() {
  return (
    <Panel title="Other elements" className="xl:h-51.5">
      <div className="mt-3 flex justify-between gap-2">
        <IconButton icon={Upload} label="Upload" />
        <IconButton icon={Download} label="Download" />
        <IconButton icon={Pencil} label="Edit" />
        <IconButton icon={Trash2} label="Delete" />
        <IconButton icon={Heart} label="Like" />
      </div>
      <Divider className="mt-5" />
      <div className="mt-5 flex items-center justify-between">
        <Frame className="h-14.5 w-19" cornerClassName="size-5" />
        <Barcode />
      </div>
    </Panel>
  );
}

function Spacing() {
  return (
    <Panel title="Spacing" note="(8pt system)" className="xl:h-51.5">
      <div className="mt-4 flex items-end justify-between">
        {spacing.map(({ label, drawn }) => (
          <figure key={label} className="flex flex-col items-center gap-2.5">
            <div className={`${drawn} bg-mint`} />
            <figcaption className="text-caption">{label}</figcaption>
          </figure>
        ))}
      </div>
    </Panel>
  );
}

/** Part 1: the design image, rebuilt. */
export function Sheet() {
  return (
    <div>
      <Header active="pricing" hrefs={sampleHrefs} account={sampleAccount} />
      <Hero />
      <div className="mt-6 grid gap-5.25 lg:grid-cols-[575fr_796fr]">
        <ColorPalette />
        <Typography />
      </div>
      <div className="mt-5.25 grid gap-5.25 md:grid-cols-2 xl:grid-cols-[390fr_308fr_317fr_319fr]">
        <Buttons />
        <Pills />
        <FormElements />
        <Cards />
      </div>
      <div className="mt-5.25 grid gap-5.25 md:grid-cols-2 xl:grid-cols-[400fr_280fr_329fr_325fr]">
        <ImageStyles />
        <Navigation />
        <OtherElements />
        <Spacing />
      </div>
    </div>
  );
}
