import { useEffect, useRef, useState } from "react";

/**
 * A live value that is applied once, when the pointer or a key is released, so a drag
 * is a single undo step.
 */
export function useCommitOnRelease(
  color: string,
  onCommit: (color: string) => void,
) {
  const [live, setLive] = useState(color);
  const draft = useRef(color);
  const committed = useRef(color);
  const commitRef = useRef(onCommit);

  useEffect(() => {
    commitRef.current = onCommit;
  });

  useEffect(() => {
    function finish() {
      if (draft.current === committed.current) return;
      committed.current = draft.current;
      commitRef.current(draft.current);
    }
    window.addEventListener("pointerup", finish);
    window.addEventListener("keyup", finish);
    return () => {
      window.removeEventListener("pointerup", finish);
      window.removeEventListener("keyup", finish);
    };
  }, []);

  function change(next: string) {
    draft.current = next;
    setLive(next);
  }

  return { live, change };
}
