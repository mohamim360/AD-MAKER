import {
  Box,
  Download,
  House,
  ImageIcon,
  Mail,
  Package,
  Tag,
  Zap,
} from "lucide-react";
import { ActionCard } from "@/components/ui/action-card";
import { Avatar } from "@/components/ui/avatar";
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
import { Logo } from "@/components/ui/logo";
import { NavItem } from "@/components/ui/nav-item";
import { Panel } from "@/components/ui/panel";
import { PasswordInput } from "@/components/ui/password-input";
import { Pill } from "@/components/ui/pill";
import { Swatch } from "@/components/ui/swatch";
import perfume from "../_photos/perfume.png";
import { PlanStates } from "./plan-states";
import { ProfileStates } from "./profile-states";
import { sampleAccount, sampleHrefs, sampleUser } from "./sheet";
import { FieldRow, pinned, Row, State } from "./state-grid";
import { StudioStates } from "./studio-states";

const buttonVariants = ["primary", "action", "secondary", "ghost", "mint"] as const;

const supporting = [
  { name: "White", hex: "#FFFFFF", color: "bg-white", outlined: true },
  { name: "Brand", hex: "#00C3B6", color: "bg-brand" },
  { name: "Mint soft", hex: "#DBEFE2", color: "bg-mint-soft" },
  { name: "Sage", hex: "#EBEFE6", color: "bg-sage" },
  { name: "Muted", hex: "#565B61", color: "bg-muted" },
  { name: "Line strong", hex: "#4E525C", color: "bg-line-strong" },
  { name: "Line", hex: "#737980", color: "bg-line" },
  { name: "Line soft", hex: "#D8D7D2", color: "bg-line-soft" },
  { name: "Barcode", hex: "#B8B7B5", color: "bg-barcode" },
  { name: "Danger", hex: "#B42318", color: "bg-danger" },
];

const type = [
  { token: "display", sample: "font-display text-display uppercase", text: "Display" },
  { token: "h1", sample: "font-display text-h1", text: "H1 Headline" },
  { token: "h2", sample: "font-display text-h2", text: "H2 Subhead" },
  { token: "logo", sample: "font-display text-logo", text: "AdMaker" },
  { token: "eyebrow", sample: "font-display text-eyebrow uppercase", text: "Eyebrow" },
  { token: "tab", sample: "font-display text-tab uppercase", text: "Header tab" },
  { token: "label", sample: "font-display text-label uppercase", text: "Button label" },
  { token: "pill", sample: "font-display text-pill uppercase", text: "Pill label" },
  { token: "pill-sm", sample: "font-display text-pill-sm uppercase", text: "Small pill label" },
  { token: "body-lg", sample: "text-body-lg", text: "Body text under a title" },
  { token: "body", sample: "text-body", text: "Body text for reading" },
  { token: "caption", sample: "text-caption", text: "Caption text" },
  { token: "small", sample: "text-small", text: "Small helper text" },
];

const steps = [
  { px: 8, size: "size-2" },
  { px: 16, size: "size-4" },
  { px: 24, size: "size-6" },
  { px: 32, size: "size-8" },
  { px: 48, size: "size-12" },
];

const radii = [
  { name: "check 4", radius: "rounded-check" },
  { name: "corner 8", radius: "rounded-corner" },
  { name: "tile 12", radius: "rounded-tile" },
  { name: "panel 16", radius: "rounded-panel" },
  { name: "header 24", radius: "rounded-header" },
  { name: "pill", radius: "rounded-pill" },
];

function Tokens() {
  return (
    <>
      <Panel title="Supporting colors">
        <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-5 xl:grid-cols-10">
          {supporting.map((color) => (
            <Swatch key={color.name} {...color} />
          ))}
        </div>
      </Panel>
      <Panel title="Type" note="(true sizes)">
        <dl className="mt-5 grid gap-4">
          {type.map(({ token, sample, text }) => (
            <div key={token} className="gap-6 md:flex md:items-baseline">
              <dt className="w-24 shrink-0 text-small text-muted">{token}</dt>
              <dd className={sample}>{text}</dd>
            </div>
          ))}
        </dl>
      </Panel>
      <Panel title="Spacing and radii" note="(true sizes)">
        <div className="mt-5 flex flex-wrap items-end gap-6">
          {steps.map(({ px, size }) => (
            <State key={px} label={String(px)}>
              <div className={`${size} bg-mint`} />
            </State>
          ))}
          {radii.map(({ name, radius }) => (
            <State key={name} label={name}>
              <div className={`size-16 border border-line-strong ${radius}`} />
            </State>
          ))}
        </div>
      </Panel>
      <Panel title="Glows">
        <div className="mt-5 flex flex-wrap items-center gap-12">
          <State label="streak">
            <div className="flex h-44 w-32 items-center justify-center">
              <Glow className="shrink-0" />
            </div>
          </State>
          <State label="corner">
            <div className="relative size-44 overflow-hidden rounded-header border border-line-strong">
              <Glow variant="corner" className="absolute -top-4 -right-40" />
            </div>
          </State>
          <State label="underline">
            <Glow variant="underline" />
          </State>
        </div>
      </Panel>
    </>
  );
}

function ButtonStates() {
  return (
    <Panel title="Button">
      {buttonVariants.map((variant) => (
        <Row key={variant}>
          {pinned.map(({ label, show }) => (
            <State key={label} label={`${variant}, ${label.toLowerCase()}`}>
              <Button
                variant={variant}
                icon={SparklesSolid}
                data-show={show}
                className="w-full max-md:px-3"
              >
                Create
              </Button>
            </State>
          ))}
          <State label={`${variant}, disabled`}>
            <Button
              variant={variant}
              icon={SparklesSolid}
              disabled
              className="w-full max-md:px-3"
            >
              Create
            </Button>
          </State>
          <State label={`${variant}, loading`}>
            <Button
              variant={variant}
              icon={SparklesSolid}
              loading
              className="w-full max-md:px-3"
            >
              Create
            </Button>
          </State>
        </Row>
      ))}
      <Row>
        <State label="as a link">
          <Button href="#button-link" variant="secondary" className="w-full">
            Link
          </Button>
        </State>
        <State label="small">
          <Button size="sm" variant="secondary" icon={Download} className="w-full">
            Small
          </Button>
        </State>
        <State label="large">
          <Button size="lg" variant="mint" icon={Package} className="w-full">
            Large
          </Button>
        </State>
        <State label="extra large">
          <Button size="xl" variant="action">
            Extra large
          </Button>
        </State>
      </Row>
    </Panel>
  );
}

function IconButtonStates() {
  return (
    <Panel title="Icon button">
      {(["square", "round", "plain"] as const).map((shape) => (
        <Row key={shape}>
          {pinned.map(({ label, show }) => (
            <State key={label} label={`${shape}, ${label.toLowerCase()}`}>
              <IconButton
                icon={Download}
                label="Download"
                shape={shape}
                data-show={show}
              />
            </State>
          ))}
          <State label={`${shape}, disabled`}>
            <IconButton icon={Download} label="Download" shape={shape} disabled />
          </State>
        </Row>
      ))}
    </Panel>
  );
}

function PillStates() {
  return (
    <>
      <Panel title="Pill">
        <Row>
          <State label="mint">
            <Pill>Mint</Pill>
          </State>
          <State label="sage">
            <Pill variant="sage">Sage</Pill>
          </State>
          <State label="outline">
            <Pill variant="outline">Outline</Pill>
          </State>
          <State label="soft">
            <Pill variant="soft">Soft</Pill>
          </State>
          <State label="with icon">
            <Pill variant="soft" icon={Package}>
              Icon
            </Pill>
          </State>
          <State label="with dot">
            <Pill variant="soft" dot>
              Dot
            </Pill>
          </State>
          <State label="small">
            <Pill variant="soft" size="sm" dot>
              Small
            </Pill>
          </State>
          <State label="large">
            <Pill variant="sage" size="lg">
              Large
            </Pill>
          </State>
          <State label="extra large">
            <Pill size="xl">Extra large</Pill>
          </State>
        </Row>
      </Panel>
      <Panel title="Choice pill">
        <Row>
          {pinned.map(({ label, show }) => (
            <State key={label} label={label}>
              <ChoicePill name={`choice-${label}`} data-show={show}>
                4:5
              </ChoicePill>
            </State>
          ))}
          <State label="Selected">
            <ChoicePill name="choice-selected" defaultChecked>
              4:5
            </ChoicePill>
          </State>
          <State label="Disabled">
            <ChoicePill name="choice-disabled" disabled>
              4:5
            </ChoicePill>
          </State>
        </Row>
      </Panel>
    </>
  );
}

function FieldStates() {
  return (
    <>
      <Panel title="Input">
        <FieldRow>
          <State label="Default">
            <Input label="Email address" icon={Mail} />
          </State>
          <State label="Hover">
            <Input label="Email address" icon={Mail} data-show="hover" />
          </State>
          <State label="Focus">
            <Input label="Email address" icon={Mail} data-show="focus" />
          </State>
          <State label="Filled">
            <Input label="Email address" icon={Mail} defaultValue="you@example.com" />
          </State>
          <State label="Error">
            <Input
              label="Email address"
              icon={Mail}
              defaultValue="you@example"
              error="Enter a full email address."
            />
          </State>
          <State label="Disabled">
            <Input label="Email address" icon={Mail} disabled />
          </State>
          <State label="No icon">
            <Input label="Headline" />
          </State>
        </FieldRow>
      </Panel>
      <Panel title="Password input">
        <FieldRow>
          <State label="Empty">
            <PasswordInput label="Password" autoComplete="off" />
          </State>
          <State label="Hidden">
            <PasswordInput
              label="Password"
              autoComplete="off"
              defaultValue="password"
            />
          </State>
          <State label="Shown">
            <PasswordInput
              label="Password"
              autoComplete="off"
              defaultValue="password"
              defaultVisible
            />
          </State>
          <State label="Hover">
            <PasswordInput label="Password" autoComplete="off" data-show="hover" />
          </State>
          <State label="Focus">
            <PasswordInput label="Password" autoComplete="off" data-show="focus" />
          </State>
          <State label="Error">
            <PasswordInput
              label="Password"
              autoComplete="off"
              defaultValue="pass"
              error="Use at least 8 characters."
            />
          </State>
          <State label="Disabled">
            <PasswordInput label="Password" autoComplete="off" disabled />
          </State>
        </FieldRow>
      </Panel>
      <Panel title="Checkbox">
        <Row>
          {pinned.map(({ label, show }) => (
            <State key={label} label={label}>
              <Checkbox data-show={show}>Remember me</Checkbox>
            </State>
          ))}
          <State label="Checked">
            <Checkbox defaultChecked>Remember me</Checkbox>
          </State>
          <State label="Checked, focus">
            <Checkbox defaultChecked data-show="focus">
              Remember me
            </Checkbox>
          </State>
          <State label="Disabled">
            <Checkbox disabled>Remember me</Checkbox>
          </State>
          <State label="Checked, disabled">
            <Checkbox defaultChecked disabled>
              Remember me
            </Checkbox>
          </State>
          <State label="Error">
            <Checkbox error="Tick this to continue.">I agree</Checkbox>
          </State>
        </Row>
      </Panel>
    </>
  );
}

function SurfaceStates() {
  return (
    <>
      <Panel title="Action card">
        <FieldRow>
          {pinned.map(({ label, show }) => (
            <State key={label} label={label}>
              <ActionCard
                href="#generate"
                icon={ImageIcon}
                title="Generate Ad"
                text="Create product ads with AI."
                data-show={show}
              />
            </State>
          ))}
        </FieldRow>
      </Panel>
      <Panel title="Nav item">
        {(["side", "tall"] as const).map((variant) =>
          [false, true].map((active) => (
            <FieldRow key={`${variant} ${active}`}>
              {pinned.map(({ label, show }) => (
                <State
                  key={label}
                  label={`${variant}, ${active ? "active, " : ""}${label.toLowerCase()}`}
                >
                  <NavItem
                    variant={variant}
                    href="#nav"
                    icon={House}
                    active={active}
                    data-show={show}
                  >
                    Home
                  </NavItem>
                </State>
              ))}
            </FieldRow>
          )),
        )}
        {[false, true].map((active) => (
          <FieldRow key={String(active)}>
            {pinned.map(({ label, show }) => (
              <State
                key={label}
                label={`tab, ${active ? "active, " : ""}${label.toLowerCase()}`}
              >
                <NavItem
                  variant="tab"
                  href="#nav"
                  icon={active ? Tag : Box}
                  active={active}
                  data-show={show}
                >
                  {active ? "Pricing" : "Studio"}
                </NavItem>
              </State>
            ))}
          </FieldRow>
        ))}
      </Panel>
      <Panel title="Header">
        <div className="mt-5 grid gap-5">
          <State label="Signed in, studio active">
            <Header
              active="studio"
              hrefs={sampleHrefs}
              account={sampleAccount}
              profile={<Avatar name={sampleUser.name} src={sampleUser.photo} />}
            />
          </State>
          <State label="Signed out">
            <Header hrefs={sampleHrefs} />
          </State>
        </div>
      </Panel>
      <Panel title="Image tile, avatar, logo">
        <Row>
          <State label="Image, loaded">
            <ImageTile src={perfume} alt="Perfume bottle" className="h-34" />
          </State>
          <State label="Image, empty">
            <ImageTile alt="No image yet" className="h-34" />
          </State>
          <State label="Avatar, photo">
            <Avatar name={sampleUser.name} src={sampleUser.photo} />
          </State>
          <State label="Avatar, initials">
            <Avatar name={sampleUser.name} />
          </State>
          <State label="Avatar, large">
            <Avatar name={sampleUser.name} src={sampleUser.photo} size="lg" />
          </State>
          <State label="Avatar, large, initials">
            <Avatar name={sampleUser.name} size="lg" />
          </State>
          <State label="Logo">
            <Logo />
          </State>
          <State label="Logo, mark only">
            <Logo markOnly />
          </State>
          <State label="Logo, on a photo">
            <div className="flex h-20 items-center justify-center rounded-panel bg-ink">
              <Logo markOnly white />
            </div>
          </State>
        </Row>
      </Panel>
      <Panel title="Divider, frame, barcode">
        <Row>
          <State label="Divider, horizontal">
            <Divider />
          </State>
          <State label="Divider, vertical">
            <div className="flex h-20">
              <Divider vertical />
            </div>
          </State>
          <State label="Frame">
            <Frame className="flex h-20 items-center justify-center text-small">
              Content
            </Frame>
          </State>
          <State label="Frame, one corner left out">
            <Frame
              omit="top-left"
              className="flex h-20 items-center justify-center text-small"
            >
              Content
            </Frame>
          </State>
          <State label="Barcode, horizontal">
            <Barcode />
          </State>
          <State label="Barcode, vertical">
            <Barcode vertical />
          </State>
          <State label="Pill in a frame">
            <Frame className="flex h-20 items-center justify-center">
              <Pill icon={Zap}>Pro</Pill>
            </Frame>
          </State>
        </Row>
      </Panel>
    </>
  );
}

/** Part 2: every state and the true token sizes. The design image does not show these. */
export function States() {
  return (
    <div className="mt-16 grid grid-cols-1 gap-5.25">
      <h2 id="tokens" className="font-display text-h1 uppercase">
        Tokens
      </h2>
      <Tokens />
      <h2 id="components" className="mt-8 font-display text-h1 uppercase">
        States
      </h2>
      <ButtonStates />
      <IconButtonStates />
      <PillStates />
      <FieldStates />
      <SurfaceStates />
      <PlanStates />
      <ProfileStates />
      <StudioStates />
    </div>
  );
}
