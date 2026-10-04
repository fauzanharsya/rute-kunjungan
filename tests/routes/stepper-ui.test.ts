import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { StepProgress } from "../../components/route/StepProgress";
import { createRouteOptimizationGuard } from "../../components/route/optimization-request-guard";

const source = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url), "utf8");

test("stepper exposes five numbered buttons and only enabled reached steps are interactive", () => {
  const html = renderToStaticMarkup(React.createElement(StepProgress, { currentStep: 1, enabledSteps: [1, 2, 3], onStepSelect: () => undefined }));
  const buttons = html.match(/<button\b[^>]*>[\s\S]*?<\/button>/g) ?? [];
  assert.equal(buttons.length, 5);
  buttons.forEach((button, index) => {
    assert.match(button, new RegExp(`>\\s*${index + 1}\\s*<`));
    assert.match(button, new RegExp(`aria-label="Langkah ${index + 1}:`));
    assert.equal(/disabled=""/.test(button), index >= 3);
    assert.match(button, new RegExp(`aria-disabled="${index >= 3}"`));
  });
  assert.match(buttons[0], /aria-current="step"/);
  assert.equal((html.match(/h-0\.5 flex-1/g) ?? []).length, 4);
  assert.match(html, /grid grid-cols-5/);
});

test("busy, unconfigured and successful-result indicators are read-only, including supplied enabled steps", () => {
  for (const props of [
    { currentStep: 3 as const, enabledSteps: [1, 2, 3], disabled: true },
    { currentStep: 5 as const, enabledSteps: [1, 2, 3, 4, 5] },
    { currentStep: 2 as const },
  ]) {
    const html = renderToStaticMarkup(React.createElement(StepProgress, { ...props, onStepSelect: () => undefined }));
    assert.equal((html.match(/ disabled=""/g) ?? []).length, 5);
    assert.equal((html.match(/aria-current="step"/g) ?? []).length, 1);
  }
});

test("optimization request guard rejects double submission and stale owner, draft or inputs", () => {
  const guard = createRouteOptimizationGuard();
  const token = guard.begin("guest:draft1:inputs1");
  assert.ok(token);
  assert.equal(guard.begin("guest:draft1:inputs1"), null);
  assert.equal(guard.isCurrent(token, "guest:draft1:inputs1"), true);
  for (const changed of ["account:user:draft1:inputs1", "guest:draft2:inputs1", "guest:draft1:inputs2"]) {
    assert.equal(guard.isCurrent(token, changed), false);
  }
  guard.invalidate();
  assert.equal(guard.isCurrent(token, "guest:draft1:inputs1"), false);
  assert.equal(guard.begin("guest:draft1:inputs1"), null);
  guard.finish(token);
  const retry = guard.begin("guest:draft1:inputs1");
  assert.ok(retry);
  assert.equal(guard.isCurrent(retry, "guest:draft1:inputs1"), true);
  guard.finish(token);
  assert.equal(guard.begin("another"), null);
  guard.finish(retry);
  assert.ok(guard.begin("another"));
});

test("route pages use explicit advance/visit policy and never recreate a missing draft on editable entry", () => {
  const hook = source("components/route/use-route-step-navigation.ts");
  assert.match(hook, /getEnabledRouteSteps\(draft, context\)/);
  assert.match(hook, /forward \? advanceToStep\(next, context\) : visitStep\(next, context\)/);
  assert.match(hook, /if \(!success\) return false/);
  assert.match(hook, /access\.status === "pending"\) return/);
  assert.match(hook, /visitStep\(target, context\)/);
  assert.match(hook, /busyRef\?\.current \|\| navigationPending/);
  for (const page of ["titik-awal", "pelanggan", "titik-akhir", "konfirmasi"]) {
    const content = source(`app/(main)/rute/${page}/page.tsx`);
    assert.doesNotMatch(content, /goToStep|startNewDraft/);
    assert.match(content, /stepper=\{stepper\}/);
  }
  assert.match(source("app/(main)/rute/page.tsx"), /startNewDraft\(\)/);
  assert.match(source("app/(main)/rute/titik-awal/page.tsx"), /navigate\("customers", true\)/);
  assert.match(source("app/(main)/rute/pelanggan/page.tsx"), /navigate\("end", true\)/);
  assert.match(source("app/(main)/rute/titik-akhir/page.tsx"), /navigate\("confirm", true\)/);
});

test("explicit creation waits for the published draft and uses the new binding before navigation", () => {
  const entry = source("app/(main)/rute/page.tsx");
  assert.match(entry, /routeDraft\.startNewDraft\(\);\s*return;/);
  assert.match(entry, /routeDraft\.draft\.id === creationRef\.current\.previousId/);
  assert.match(entry, /if \(routeDraft\.visitStep\("start", context\)\)/);
  assert.match(entry, /creationRef\.current\.navigating = true/);
});

test("selection edits persist immediately and optimization guards canonical input before result handoff", () => {
  for (const component of ["CustomerSelectionStep", "RouteConfirmation"]) {
    const content = source(`components/route/${component}.tsx`);
    assert.match(content, /onSelectionChange\(/);
    assert.doesNotMatch(content, /useState<string\[\]>\(/);
  }
  const confirm = source("app/(main)/rute/konfirmasi/page.tsx");
  assert.match(confirm, /pendingRef\.current/);
  assert.match(confirm, /signal: controller\.signal/);
  assert.match(confirm, /guard\.isCurrent\(token, latest\.signature\)/);
  assert.match(confirm, /getRouteDraftInputKey\(latestDraft\) !== inputKey/);
  assert.match(confirm, /markResultReady\(inputKey\)/);
  assert.ok(confirm.indexOf("markResultReady(inputKey)") < confirm.indexOf('router.push("/rute/hasil")'));
  assert.match(confirm, /abortRef\.current\?\.abort\(\)/);
  assert.doesNotMatch(confirm, /endPoint \?\? .*startPoint/);
  assert.match(source("components/route/RouteResult.tsx"), /<StepProgress currentStep=\{5\} disabled \/>/);
  assert.match(source("app/(main)/rute/hasil/page.tsx"), /onBack=\{handleGoHome\}/);
});

test("busy rendering does not invalidate its own request and failed responses cannot finalize the draft", () => {
  const confirm = source("app/(main)/rute/konfirmasi/page.tsx");
  const signature = confirm.match(/const signature = [^\n]+/)?.[0];
  assert.ok(signature);
  assert.doesNotMatch(signature, /\bbusy\b|optimizing/);
  assert.match(confirm, /guardRef\.current\.invalidate\(\);\s*\}, \[signature\]\)/);
  assert.ok(confirm.indexOf("if (!res.ok || !parsedResponse.valid)") < confirm.indexOf("markResultReady(inputKey)"));
  assert.match(confirm, /if \(!latest\.markResultReady\(inputKey\)\) \{\s*sessionStorage\.removeItem\(ROUTE_RESULT_SNAPSHOT_KEY\)/);
});

test("settings gate forward confirmation without blocking end-point editing", () => {
  const page = source("app/(main)/rute/titik-akhir/page.tsx");
  assert.match(page, /const error = routeDraft\.error \?\? customerData\.error;/);
  assert.match(page, /continueDisabled=\{!context\.settingsReady \|\| !context\.settingsValid\}/);
  assert.match(page, /continueFeedback=\{settingsData\.error \?/);
  assert.match(source("components/route/EndPointStep.tsx"), /effectiveEndPoint !== null && !continuePending && !continueDisabled/);
});
