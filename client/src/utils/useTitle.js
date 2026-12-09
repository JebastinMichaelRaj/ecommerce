import { useEffect } from 'react';

export default function useTitle(title) {
  useEffect(() => {
    document.title = title ? `${title} · Hearth & Hand` : 'Hearth & Hand — everyday things, made well';
  }, [title]);
}
