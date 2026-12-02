(() => {
  const maskSelector = '[data-spoiler][aria-expanded="false"]';
  const scatterDuration = 280;
  const turn = 2 * Math.PI;

  function makeParticles(width, height) {
    const count = Math.max(3, Math.ceil(width * height / 78));
    return Array.from({ length: count }, () => ({
      phase: Math.random() * turn,
      speed: 0.7 + Math.random() * 0.9,
      radius: 0.45 + Math.random() * 0.65,
      opacity: 0.35 + Math.random() * 0.6
    }));
  }

  function particlePose(particle, index, line, time) {
    const phase = particle.phase + time * particle.speed;
    const spacing = line.width / line.particles.length;
    const radius = Math.min(particle.radius, line.width / 5);
    return {
      x: line.x + spacing * (index + 0.5) + Math.sin(phase) * Math.min(spacing * 1.5, 6),
      y: line.y + line.height * (0.5 + 0.39 * Math.sin(phase)),
      radius,
      opacity: particle.opacity * (0.8 + 0.2 * Math.cos(phase * 2))
    };
  }

  function drawParticle(context, { x, y, radius, opacity }) {
    context.globalAlpha = opacity;
    context.beginPath();
    context.arc(x, y, radius, 0, turn);
    context.fill();
  }

  window.mountCommentSpoilerParticles = (content, { draft = false } = {}) => {
    const selector = draft ? '[data-spoiler]' : maskSelector;
    if (!draft && !content.querySelector(selector)) return null;

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) return null;
    canvas.className = 'comment-spoiler__particles';
    canvas.setAttribute('aria-hidden', 'true');
    const layer = draft ? content.parentElement : content;
    layer.append(canvas);

    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let lines = [];
    let bursts = [];
    let frame = 0;
    let visible = false;
    let layerHeight = 0;

    function render(now) {
      const time = reducedMotion.matches ? 0 : now / 1000;
      context.clearRect(0, 0, canvas.width, canvas.height);
      context.fillStyle = '#000';

      for (const line of lines) {
        if (line.y + line.height <= 0 || line.y >= layerHeight) continue;
        context.save();
        context.beginPath();
        context.roundRect(line.x, line.y, line.width, line.height, 4);
        context.clip();
        line.particles.forEach((particle, index) => drawParticle(context, particlePose(particle, index, line, time)));
        context.restore();
      }

      bursts = bursts.filter(({ start }) => now < start + scatterDuration);
      for (const { start, particles } of bursts) {
        const progress = Math.max(0, now - start) / scatterDuration;
        const distance = 1 - (1 - progress) ** 2;
        for (const { pose, dx, dy } of particles) {
          drawParticle(context, {
            ...pose,
            x: pose.x + dx * distance,
            y: pose.y + dy * distance,
            opacity: pose.opacity * (1 - progress)
          });
        }
      }
    }

    function tick(now) {
      frame = 0;
      render(now);
      syncPlayback();
    }

    function syncPlayback() {
      if (!lines.length && !bursts.length) {
        cancelAnimationFrame(frame);
        frame = 0;
        if (draft) return;
        observer.disconnect();
        resize.disconnect();
        reducedMotion.removeEventListener('change', updateMotion);
        canvas.remove();
      } else if (visible && !reducedMotion.matches) {
        if (!frame) frame = requestAnimationFrame(tick);
      } else {
        cancelAnimationFrame(frame);
        frame = 0;
      }
    }

    function updateMotion() {
      if (reducedMotion.matches) bursts = [];
      render(performance.now());
      syncPlayback();
    }

    function measure() {
      if (!canvas.isConnected) return;
      const bounds = canvas.getBoundingClientRect();
      layerHeight = bounds.height;
      const density = Math.min(window.devicePixelRatio || 1, 2);
      const width = Math.ceil(bounds.width * density);
      const height = Math.ceil(bounds.height * density);
      if (canvas.width !== width || canvas.height !== height) {
        canvas.width = width;
        canvas.height = height;
      }
      context.setTransform(density, 0, 0, density, 0, 0);

      const nextLines = [];
      for (const mask of content.querySelectorAll(selector)) {
        for (const rect of mask.getClientRects()) {
          if (!rect.width || !rect.height) continue;
          const id = mask.dataset.spoiler;
          const previous = lines[nextLines.length];
          const sameSize = previous?.id === id && previous.width === rect.width && previous.height === rect.height;
          nextLines.push({
            id,
            x: rect.left - bounds.left,
            y: rect.top - bounds.top,
            width: rect.width,
            height: rect.height,
            particles: sameSize ? previous.particles : makeParticles(rect.width, rect.height)
          });
        }
      }
      lines = nextLines;
      updateMotion();
    }

    function reveal(id, point) {
      const now = performance.now();
      if (point && !reducedMotion.matches) {
        const bounds = canvas.getBoundingClientRect();
        const x = point.clientX - bounds.left;
        const y = point.clientY - bounds.top;
        const particles = [];
        for (const line of lines) {
          if (line.id !== id) continue;
          line.particles.forEach((particle, index) => {
            const pose = particlePose(particle, index, line, now / 1000);
            const angle = Math.atan2(pose.y - y, pose.x - x) + Math.sin(particle.phase) * 0.65;
            const distance = 30 + particle.speed * 22;
            particles.push({ pose, dx: Math.cos(angle) * distance, dy: Math.sin(angle) * distance });
          });
        }
        if (particles.length) bursts.push({ start: now, particles });
      }

      lines = lines.filter((line) => line.id !== id);
      render(now);
      syncPlayback();
    }

    const observer = new IntersectionObserver(([entry]) => {
      visible = entry.isIntersecting;
      syncPlayback();
    });
    const resize = new ResizeObserver(measure);
    observer.observe(content);
    resize.observe(content);
    if (draft) content.addEventListener('scroll', measure, { passive: true });
    reducedMotion.addEventListener('change', updateMotion);
    document.fonts.ready.then(measure);
    measure();
    return { reveal, refresh: measure };
  };
})();
