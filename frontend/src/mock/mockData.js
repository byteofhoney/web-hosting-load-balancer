export const SERVER_DEFS = [
  { id: 'server-a', name: 'Server A', url: 'http://192.168.43.11:3001' },
  { id: 'server-b', name: 'Server B', url: 'http://192.168.43.12:3002' },
]

export const STATIC_PATHS = [
  '/images/server-rack.jpg',
  '/images/network-cables.jpg',
  '/images/network-switch.jpg',
  '/images/data-center.jpg',
  '/images/fiber-optic.jpg',
  '/images/global-network.jpg',
  '/images/wifi-router.jpg',
  '/images/coding-laptop.jpg',
  '/assets/index-3f2a1b.js',
  '/assets/index-9c7d2e.css',
]

export const PAGE_PATHS = ['/', '/gallery', '/about', '/dashboard']
export const API_PATHS = ['/api/info']
export const CLIENT_IPS = ['192.168.43.25', '192.168.43.31']

export function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}

export function randomBetween(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min
}