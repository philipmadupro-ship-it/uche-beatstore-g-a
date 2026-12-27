# Beatstore workspace implementation guide

Use the Library track page, Now Playing and Studio as the references for new workspace views. Keep the existing public store theme choices separate from workspace styling.

## Building a screen

1. Start with the dashboard layout and PageContainer. Open at the title. Only an explicit deep link should reveal a lower panel.
2. Use the semantic colors in src/app/globals.css. The default page, card and hover shades are #090909, #0D0D0D and #111111. Use white for primary text. Keep color in artwork, signal data, status indicators and deliberate creator themes.
3. Give the track title priority. Use Synkopy at 28px on compact Now Playing and 32px on desktop, with 11px metadata directly below. Use MarqueeText for long player titles. Preserve the full accessible name, pause on hover and respect reduced motion. In editing views, wrap the title across two lines.
4. Use the workspace-action class for short labeled actions. It provides a 32px height, 6px corners and shared focus, hover, pressed and disabled states. Use GlassPlayButton for standalone playback and StudioTransport for the audio player. Preserve touch areas when reducing a glyph.
5. For a ⋯ menu, use ActionMenu and trackDestinations. Bind the player to currentTrack.id, never a highlighted row or queue index. Keep editing actions out of public players. View details starts at the top. Lyrics Studio and Version history are explicit deep links. Send to studio loads the selected source.
6. Use TrackPanel for expandable sections. Give each track its own keyed editing subtree. Use lazy mounting for expensive panels without a deep link. A directly addressed section must have its content ready before measuring scroll. Keep Topline last.

## Example

```tsx
import { TrackPanel } from '@/components/ui/TrackPanel';
import { ToplineRecorder } from '@/components/lyrics/ToplineRecorder';

export function TrackTools({ trackId }: { trackId: string }) {
  return (
    <TrackPanel key={trackId} title="Topline" lazy>
      <ToplineRecorder trackId={trackId} />
    </TrackPanel>
  );
}
```

## Acceptance checks

- Compare 320px, 390px, 1280px and 1440px widths. Verify long titles, real artwork, an empty track and reduced motion. Check hover, focus, Escape and touch separately.
- Play a song, press Next, open ⋯ beside Queue and choose Lyrics Studio. Confirm the new song is still playing and the editor is visible above the mini-player. Check that edits save to that song.
- Close Lyrics Studio. From ⋯ select View details on the same song. Confirm the title is at the top. Use Versions to open history directly.
- Expand and collapse each Studio panel. Keep unsaved edits mounted. Opening an arrangement or learning its duration should never write data. Split once and check that one save reaches the selected track.
- Run TypeScript, lint on changed files, the UI and player unit suites, and the Playwright project-playback, track-menu-destinations and store-nowplaying-layout checks. Review screenshots separately from automated test results.

## Header spacing

Keep the app header 56px tall. On a 390px phone leave 16px at the outside and 12px between utility controls. On a wide desktop use 32px outside and 16px between controls. Step down to 8px gaps on narrow phones. Keep the primary navigation centered between the brand and utilities. The expanded player pairs Queue with ⋯ using the same spacing steps.

## Desktop track density

Library → All tracks → List → Columns lets people choose 52, 60 or 68 px rows. The compact default keeps a 40 px square cover. Keep header and row grid columns aligned and use the existing desktop preference store for saved layouts. Phone and grid layouts stay independent.
