import backgroundPhoto from '../assets/background-foliage.jpg'

function BackgroundPhoto() {
  return (
    <div className="page-photo" aria-hidden="true">
      <img src={backgroundPhoto} alt="" />
    </div>
  )
}

export default BackgroundPhoto
