import { useEffect } from 'react'

function useDocumentTitle(title) {
  useEffect(() => {
    document.title = title
      ? `${title} | Web Hosting LB`
      : 'Web Hosting Load Balancer'
  }, [title])
}

export default useDocumentTitle