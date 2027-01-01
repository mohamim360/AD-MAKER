"use client";

import { Plus, RotateCw, Send, Trash2 } from "lucide-react";
import { useState } from "react";
import { HeadlineField } from "@/app/studio/_parts/headline-field";
import { Preview } from "@/app/studio/_parts/preview";
import { toolOf, tools } from "@/app/studio/_parts/tools";
import { AdStage, AdTile } from "@/components/ui/ad-tile";
import { Button } from "@/components/ui/button";
import { ChatBubble } from "@/components/ui/chat-bubble";
import { ChatRow } from "@/components/ui/chat-row";
import { Drawer } from "@/components/ui/drawer";
import { IconButton } from "@/components/ui/icon-button";
import { Menu } from "@/components/ui/menu";
import { Panel } from "@/components/ui/panel";
import { PromptBox } from "@/components/ui/prompt-box";
import { UploadBox } from "@/components/ui/upload-box";
import type { Ad } from "@/lib/data/types";
import avatar from "../_photos/avatar.png";
import perfume from "../_photos/perfume.png";
import { FieldRow, pinned, Row, State } from "./state-grid";

const statuses = ["queued", "running", "succeeded", "failed"] as const;
const photo = perfume.src;
const nothing = () => {};

const add = <IconButton icon={Plus} label="Add a photo" shape="plain" />;
const send = <IconButton icon={Send} label="Send" shape="plain" />;

const sampleMenu = (
  <Menu label="Options">
    <Button variant="secondary" size="sm" icon={Trash2} className="w-full">
      Delete chat
    </Button>
  </Menu>
);

function AdStates() {
  return (
    <Panel title="Ad tile">
      <Row>
        {statuses.map((status) => (
          <State key={status} label={status}>
            <AdTile
              status={status}
              src={status === "succeeded" ? photo : undefined}
              alt="Ad 1"
              className="h-37 w-full"
            />
          </State>
        ))}
        <State label="succeeded, selected">
          <AdTile status="succeeded" src={photo} alt="Ad 1" selected className="h-37 w-full" />
        </State>
        <State label="succeeded, focus">
          <AdTile
            status="succeeded"
            src={photo}
            alt="Ad 1"
            data-show="focus"
            className="h-37 w-full"
          />
        </State>
        <State label="failed, selected">
          <AdTile status="failed" alt="Ad 1" selected className="h-37 w-full" />
        </State>
        <State label="succeeded, hover">
          <AdTile
            status="succeeded"
            src={photo}
            alt="Ad 1"
            data-show="hover"
            className="h-37 w-full"
          />
        </State>
      </Row>
      <FieldRow>
        <State label="large, empty">
          <AdStage
            status="empty"
            alt=""
            ratio={4 / 5}
            note="Your ad shows up here."
            className="aspect-4/5"
          />
        </State>
        <State label="large, queued">
          <AdStage
            status="queued"
            alt=""
            ratio={4 / 5}
            note="It starts in a moment."
            className="aspect-4/5"
          />
        </State>
        <State label="large, running">
          <AdStage
            status="running"
            alt=""
            ratio={4 / 5}
            note="Usually under a minute."
            className="aspect-4/5"
          />
        </State>
        <State label="large, failed">
          <AdStage
            status="failed"
            alt=""
            ratio={4 / 5}
            note="No generation used."
            className="aspect-4/5"
          >
            <Button variant="secondary" size="sm" icon={RotateCw}>
              Try again
            </Button>
          </AdStage>
        </State>
        <State label="large, 1:1">
          <AdStage status="succeeded" src={photo} alt="Ad" ratio={1} className="aspect-4/5" />
        </State>
        <State label="large, 4:5">
          <AdStage status="succeeded" src={photo} alt="Ad" ratio={4 / 5} className="aspect-4/5" />
        </State>
        <State label="large, 16:9">
          <AdStage status="succeeded" src={photo} alt="Ad" ratio={16 / 9} className="aspect-4/5" />
        </State>
      </FieldRow>
    </Panel>
  );
}

function ChatStates() {
  return (
    <>
      <Panel title="Chat bubble">
        <div className="mt-5 grid gap-x-6 gap-y-5 md:grid-cols-2">
          <State label="user">
            <ChatBubble author="user" text="Make it brighter." time="10:24" />
          </State>
          <State label="assistant">
            <ChatBubble
              author="assistant"
              text={"Here’s your edit.\n\nWant a warmer version too?"}
              time="10:25"
            />
          </State>
          <State label="user, with photo">
            <ChatBubble
              author="user"
              text="An ad for this perfume."
              time="10:26"
              photoUrl={photo}
            />
          </State>
          <State label="user, with an edit">
            <ChatBubble
              author="user"
              text="The glass ring behind the bottle."
              time="10:27"
              edit={{ ...toolOf("remove"), sourceUrl: photo }}
            />
          </State>
          <State label="team, you">
            <ChatBubble
              author="user"
              sender={{ name: "Ada Test", photoUrl: null, isYou: true }}
              text="Make it brighter."
              time="10:28"
            />
          </State>
          <State label="team, a teammate with a photo">
            <ChatBubble
              author="user"
              sender={{ name: "Max Test", photoUrl: avatar.src, isYou: false }}
              text="And a warmer background, please."
              time="10:29"
            />
          </State>
          <State label="team, a long name">
            <ChatBubble
              author="user"
              sender={{
                name: "Maximiliana Wolfeschlegelsteinhausen-Bergerdorff",
                photoUrl: null,
                isYou: false,
              }}
              text="Same again."
              time="10:30"
            />
          </State>
          <State label="team, no name from Clerk">
            <ChatBubble
              author="user"
              sender={{ name: "Teammate", photoUrl: null, isYou: false }}
              text="Try the wide one."
              time="10:31"
            />
          </State>
        </div>
      </Panel>
      <Panel title="Chat row">
        <FieldRow>
          {[
            { label: "Default", show: undefined, active: false },
            { label: "Focus", show: "focus", active: false },
            { label: "Active, with menu", show: undefined, active: true },
          ].map(({ label, show, active }) => (
            <State key={label} label={label}>
              <ChatRow
                href="#chat"
                title="Perfume Campaign"
                date="10:24"
                photoUrl={photo}
                active={active}
                data-show={show}
                menu={sampleMenu}
              />
            </State>
          ))}
          <State label="No photo, long title">
            <ChatRow
              href="#chat"
              title="A very long chat title that has to be cut"
              date="Oct 26"
              photoUrl={null}
            />
          </State>
        </FieldRow>
      </Panel>
    </>
  );
}

function ToolStates() {
  return (
    <Panel title="Edit tools">
      <Row>
        {tools.map(({ id, label, icon }) => (
          <State key={id} label={`${id}, active`}>
            <Button variant="mint" size="sm" icon={icon} aria-pressed>
              {label}
            </Button>
          </State>
        ))}
        {tools.map(({ id, label, icon }) => (
          <State key={id} label={`${id}, no ad to edit`}>
            <Button variant="secondary" size="sm" icon={icon} disabled>
              {label}
            </Button>
          </State>
        ))}
      </Row>
    </Panel>
  );
}

const versions = (count: number): Ad[] =>
  Array.from({ length: count }, (_, index) => {
    const image = { src: photo, downloadUrl: photo, fileName: "ad.png" };
    return {
      id: String(index),
      parentId: index ? "0" : null,
      status: "succeeded",
      refused: false,
      images: { square: image, portrait: image, wide: null },
      headline: null,
      fill: null,
    };
  });

function HeadlineStates() {
  const glow = { text: "Glow in every drop", tone: "dark" } as const;
  return (
    <Panel title="Headline field">
      <div className="mt-5 grid items-start gap-x-6 gap-y-5 md:grid-cols-2 xl:grid-cols-3">
        <State label="Empty">
          <HeadlineField saved={null} onSave={nothing} />
        </State>
        <State label="Saved, dark. Type to see the check">
          <HeadlineField saved={glow} onSave={nothing} />
        </State>
        <State label="Saved, light">
          <HeadlineField saved={{ ...glow, tone: "light" }} onSave={nothing} />
        </State>
        <State label="Saving">
          <HeadlineField saved={glow} onSave={nothing} saving />
        </State>
        <State label="Error">
          <HeadlineField
            saved={glow}
            onSave={nothing}
            error="We couldn’t draw that headline. Try other words."
          />
        </State>
        <State label="Off, no finished ad">
          <HeadlineField saved={null} />
        </State>
      </div>
    </Panel>
  );
}

function FillStates() {
  const [ad] = versions(1);
  const states = [
    { label: "never asked for", fill: null },
    { label: "waiting", fill: "queued" },
    { label: "running", fill: "running" },
    { label: "failed", fill: "failed" },
    { label: "never asked for, without a plan", fill: null, blocked: "This team needs a plan." },
  ] as const;
  return (
    <Panel title="16:9 of an ad">
      <div className="mt-5 grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        {states.map(({ label, fill, ...rest }) => (
          <State key={label} label={label}>
            <Preview
              {...rest}
              ads={[ad]}
              selected={{ ...ad, fill }}
              format="wide"
              resizing
              onEdit={nothing}
              onHeadline={nothing}
            />
          </State>
        ))}
      </div>
    </Panel>
  );
}

function VersionStates() {
  const [four, six] = [versions(4), versions(6)];
  return (
    <Panel title="Versions of an ad">
      <div className="mt-5 grid items-start gap-6 md:grid-cols-2 xl:grid-cols-3">
        <State label="four, the third is open">
          <Preview ads={four} areVersions selected={four[2]} format="portrait" onEdit={nothing} />
        </State>
        <State label="six, the last is open">
          <Preview ads={six} areVersions selected={six[5]} format="portrait" onEdit={nothing} />
        </State>
      </div>
    </Panel>
  );
}

function PromptStates() {
  return (
    <Panel title="Prompt box">
      <div className="mt-5 grid items-start gap-x-6 gap-y-5 md:grid-cols-2">
        {pinned
          .filter(({ show }) => show !== "pressed")
          .map(({ label, show }) => (
            <State key={label} label={label}>
              <PromptBox
                label="Describe your next edit"
                placeholder="Describe your next edit…"
                leading={add}
                trailing={send}
                data-show={show}
              />
            </State>
          ))}
        <State label="Filled, more than one line">
          <PromptBox
            label="Describe your ad"
            leading={add}
            trailing={send}
            defaultValue={
              "Luxurious, modern, minimal. Use soft light, flower elements and an elegant headline.\nKeep the bottle in the middle."
            }
          />
        </State>
        <State label="Error">
          <PromptBox
            label="Describe your ad"
            trailing={send}
            error="Describe the ad first."
          />
        </State>
        <State label="Disabled">
          <PromptBox label="Describe your ad" trailing={send} disabled />
        </State>
      </div>
    </Panel>
  );
}

function UploadStates() {
  const box = {
    title: "Drop a product photo here",
    hint: "JPG, PNG or WebP, up to 10 MB",
    accept: "image/*",
    onPick: nothing,
    onClear: nothing,
  };
  return (
    <Panel title="Upload box">
      <FieldRow>
        <State label="Empty">
          <UploadBox {...box} photoUrl={null} />
        </State>
        <State label="Dragging">
          <UploadBox {...box} photoUrl={null} show="dragging" />
        </State>
        <State label="Loading">
          <UploadBox {...box} photoUrl={null} loading />
        </State>
        <State label="Error">
          <UploadBox {...box} photoUrl={null} error="Use a JPG, PNG or WebP photo." />
        </State>
        <State label="Filled">
          <UploadBox {...box} photoUrl={photo} />
        </State>
      </FieldRow>
    </Panel>
  );
}

function OverlayStates() {
  const [open, setOpen] = useState(false);
  return (
    <Panel title="Menu and drawer">
      <Row>
        <State label="menu, press to open">{sampleMenu}</State>
        <State label="drawer, press to open">
          <Button variant="secondary" onClick={() => setOpen(true)}>
            Open
          </Button>
          <Drawer open={open} onClose={() => setOpen(false)} title="Chats">
            <p className="text-body">Anything fits here.</p>
          </Drawer>
        </State>
      </Row>
    </Panel>
  );
}

/** The components the studio added. */
export function StudioStates() {
  return (
    <>
      <AdStates />
      <ChatStates />
      <ToolStates />
      <VersionStates />
      <HeadlineStates />
      <FillStates />
      <PromptStates />
      <UploadStates />
      <OverlayStates />
    </>
  );
}
