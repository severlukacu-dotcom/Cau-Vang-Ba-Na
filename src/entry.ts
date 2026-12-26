import { startScene } from './main'
import './style.css'
import preview from './assets/preview.webp?inline'

const canvas = document.querySelector<HTMLCanvasElement>('#view')!
function unavailable(text: string) {
  const loader = document.getElementById('loader')!
  loader.classList.add('unavailable')
  loader.style.backgroundImage = 'linear-gradient(#17162244,#10172498), url(' + preview + ')'
  loader.querySelector('small')!.textContent = text
  document.getElementById('hud')!.hidden = true
  const retry = document.createElement('button')
  retry.className = 'glass'
  retry.textContent = 'Thử lại'
  retry.onclick = () => location.reload()
  loader.append(retry)
}
const context = canvas.getContext('webgl2', {
  powerPreference: 'high-performance',
  alpha: false,
  antialias: false,
  preserveDrawingBuffer: false,
})
if (
  !context ||
  !(
    context.getExtension('EXT_color_buffer_float') ||
    context.getExtension('EXT_color_buffer_half_float')
  )
) {
  unavailable(
    'Thiết bị chưa hỗ trợ hoặc đang tắt WebGL 2. Hãy mở bằng Safari hoặc Chrome có tăng tốc đồ họa để đi bộ trên cầu.',
  )
} else {
  try {
    startScene()
  } catch {
    unavailable('Không thể dựng cảnh 3D. Hãy đóng bớt các thẻ đang mở và thử lại.')
  }
}
