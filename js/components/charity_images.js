export function show_charity_images(charity, logo, photo) {
    function show_image(image, source) {
        image.hidden = !charity.consent || !source;
        if (image.hidden) image.removeAttribute("src");
        else image.src = source;
    }

    show_image(logo, charity.logo);
    show_image(photo, charity.photo);
    photo.alt = photo.hidden ? "" : charity.photoDescription;
}
