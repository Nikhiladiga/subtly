// Last Light. The poster and the moving scene share a deterministic clock.
function seascape(canvas) {
  const c = canvas.getContext('2d')
  const { sin, cos, PI } = Math
  const ink = '#102238',
    gold = '#ffce87'
  function rect(color, ...args) {
    c.fillStyle = color
    c.fillRect(...args)
  }
  function poly(color, ...pts) {
    c.fillStyle = color
    c.beginPath()
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.fill()
  }
  function disk(color, x, y, r) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, r, 0, PI * 2)
    c.fill()
  }
  function line(color, w, ...pts) {
    c.beginPath()
    c.strokeStyle = color
    c.lineWidth = w
    for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1])
    c.stroke()
  }
  let seed = 7
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647
  const ripples = Array.from({ length: 750 }, () => [
    random() * 1200,
    random(),
    random() * 50 + 4,
    random() * 6,
  ])
  const clouds = Array.from({ length: 55 }, () => [
    random() * 1250,
    random() * 360,
    random() * 195 + 20,
    random() * 12 + 1,
  ])
  const trees = Array.from({ length: 65 }, () => [
    random() * 330,
    random() * 68 + 18,
  ])
  const grain = document.createElement('canvas')
  grain.width = grain.height = 180
  const g = grain.getContext('2d'),
    pixels = g.createImageData(180, 180)
  for (let i = 0; i < pixels.data.length; i += 4) {
    pixels.data[i] =
      pixels.data[i + 1] =
      pixels.data[i + 2] =
        random() > 0.5 ? 255 : 0
    pixels.data[i + 3] = random() * 23
  }
  g.putImageData(pixels, 0, 0)
  const texture = c.createPattern(grain, 'repeat')
  return function paint(seconds) {
    const a = (seconds * PI) / 12
    rect('#ed9277', 0, 0, 1200, 840)
    for (let y = 0; y < 510; y++) {
      const u = y / 510
      rect(
        'rgb(' +
          [74 + 181 * Math.min(1, u * 1.45), 82 + 108 * u, 133 - 16 * u].join(
            ',',
          ) +
          ')',
        0,
        y,
        1200,
        1,
      )
    }
    disk('#ffe6a6', 424, 349, 121)
    for (const [x, y, w, h] of clouds) {
      const left = x - 60 + 24 * sin(a + y)
      poly(
        y < 220 ? '#644f7c66' : '#ffc18399',
        left,
        y,
        left + w * 0.45,
        y - h,
        left + w * 0.74,
        y - h * 0.6,
        left + w,
        y,
      )
    }
    poly(
      '#b0666a',
      0,
      350,
      126,
      386,
      191,
      410,
      290,
      425,
      355,
      461,
      430,
      474,
      690,
      446,
      935,
      385,
      1200,
      345,
      1200,
      520,
      0,
      520,
    )
    poly(
      '#624b68',
      0,
      371,
      112,
      406,
      188,
      447,
      272,
      453,
      347,
      489,
      469,
      497,
      713,
      489,
      760,
      444,
      820,
      433,
      914,
      389,
      1200,
      343,
      1200,
      525,
      0,
      525,
    )
    rect('#365570', 0, 502, 1200, 338)
    poly('#a56b74', 0, 502, 1200, 502, 1200, 522, 580, 562, 0, 551)
    poly(
      '#213d55',
      0,
      648,
      297,
      669,
      543,
      663,
      911,
      638,
      1200,
      657,
      1200,
      840,
      0,
      840,
    )
    for (const [x, k, w, f] of ripples) {
      const y = 502 + 338 * k * k
      const glow = Math.abs(x - 410 + 40 * sin(f + a)) < 110 - 60 * k
      rect(
        glow ? '#ffc087bb' : k > 0.7 ? '#0f263fc0' : '#ffd0a751',
        x + sin(a * 2 + f) * 12,
        y + sin(f + a * 3) * 2,
        w * (k + 0.3),
        1 + 3 * k,
      )
    }
    poly(
      '#223350',
      617,
      522,
      721,
      474,
      735,
      447,
      852,
      409,
      960,
      395,
      1200,
      395,
      1200,
      572,
      920,
      544,
    )
    for (const [x, h] of trees) {
      const base = 449 - x * 0.16
      poly(ink, 880 + x - 13, base, 880 + x, base - h, 880 + x + 13, base)
    }
    poly(
      ink,
      673,
      540,
      742,
      497,
      787,
      446,
      881,
      419,
      976,
      404,
      1200,
      356,
      1200,
      603,
      1095,
      596,
      1028,
      555,
      930,
      569,
      829,
      547,
    )
    // Keeper's cottage and alternating painted bands on the tower.
    rect('#d18a72', 895, 363, 105, 49)
    poly(ink, 882, 369, 913, 334, 980, 334, 1013, 369)
    for (let x = 910; x < 991; x += 30) rect(gold, x, 381, 11, 15)
    poly('#ffe1ae', 814, 431, 834, 246, 870, 246, 893, 416)
    poly('#ce5048', 820, 367, 826, 316, 878, 316, 885, 367)
    poly('#482c4d77', 861, 249, 870, 246, 894, 419, 867, 422)
    rect(ink, 828, 248, 48, 15)
    rect(ink, 812, 241, 80, 8)
    rect(ink, 831, 207, 42, 34)
    rect('#fff0a6', 836, 212, 32, 24)
    poly(ink, 821, 208, 851, 185, 884, 208)
    rect(ink, 850, 161, 3, 35)
    disk(ink, 851, 167, 5)
    for (let x = 815; x < 895; x += 12) rect(ink, x, 225, 2, 19)
    rect(ink, 814, 225, 77, 2)
    for (let y = 279; y < 414; y += 51) rect(ink, 843, y, 7, 15)
    poly(
      '#ffecab49',
      846,
      218,
      846,
      230,
      140,
      329 + 70 * sin(a),
      140,
      219 + 70 * sin(a),
    )
    disk('#fff6c0', 847, 223, 8)
    // The boat rocks about its waterline.
    c.save()
    c.translate(380 + 85 * sin(a), 641 + 4 * sin(4 * a))
    c.rotate(0.037 * sin(5 * a))
    poly(ink, -112, -26, 108, -26, 79, 1, -82, 1)
    rect('#df7353', -90, -14, 173, 5)
    rect(ink, -3, -235, 6, 212)
    poly('#ffdfa9', -12, -222, -12, -40, -109, -40)
    poly('#eee0c2', 7, -200, 82, -64, 107, -40, 7, -40, 18, -102)
    poly('#df674e', -4, -233, -56, -219, -4, -210)
    line(ink, 2, 2, -223, 108, -24)
    rect(ink, -55, -42, 54, 20)
    rect(gold, -48, -39, 16, 9)
    c.restore()
    for (let i = 0; i < 7; i++) {
      const x = 210 + i * 72 + 48 * sin(a + i * 0.4),
        y = 180 + 34 * cos(i * 4 + a) + 20 * sin(a)
      const h = 9 * sin(a * 9 + i * 2),
        w = 11 + 6 * cos(i)
      line(
        ink,
        3,
        x - w,
        y - h,
        x - 4,
        y - 2,
        x,
        y + 3,
        x + 5,
        y - 2,
        x + w,
        y - h,
      )
    }
    poly(ink, 0, 708, 96, 742, 151, 758, 350, 807, 536, 840, 0, 840)
    poly(ink, 825, 840, 977, 767, 1000, 728, 1140, 699, 1200, 644, 1200, 840)
    rect(texture, 0, 0, 1200, 840)
  }
}
