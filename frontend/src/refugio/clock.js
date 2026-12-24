// Elegir el paso más cercano evita alternar entre cero y dos pasos cuando
// Chromium redondea la marca de un cuadro de 60 Hz a décimas de milisegundo.
const interval = 1000 / 60
export function simulationClock() {
  let previous = null
  let debt = 0
  return (time) => {
    if (time === null || previous === null) {
      previous = time
      debt = 0
      return 0
    }
    debt += Math.max(0, Math.min(100, time - previous))
    previous = time
    const steps = Math.round(debt / interval)
    debt -= steps * interval
    return Math.min(5, steps)
  }
}
