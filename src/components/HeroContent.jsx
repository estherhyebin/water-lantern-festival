import './HeroContent.css'

function HeroContent() {
  return (
    <div className="hero-content">
      <p>
        Design a floating lantern and
        <br />
        watch thousands illuminate the water.
        <br />
        A magical evening of music, food,
        <br />
        and moments you&apos;ll carry forever.
      </p>
      <a className="hero-content__tickets" href="#find-an-event">
        <span className="hero-content__tickets-text">Buy your tickets</span>
        {' →'}
      </a>
    </div>
  )
}

export default HeroContent
