import FutsalTitleComponent from "../../components/common/title/futsal.title.components";
import FutsalCardComponent from "../../components/common/cards/futsal.card.components";
import { useEffect, useState } from "react";
import futsalSvc from "../../services/futsal.service";
import LoadingComponents, { LoadingSize } from "../../components/loading/loading.components";

// Get user location
const getUserLocation = (): Promise<{ lat: number; lng: number }> => {
    return new Promise((resolve, reject) => {
        if (!navigator.geolocation) return reject("Geolocation not supported");
        navigator.geolocation.getCurrentPosition(
            (pos) => resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude }),
            (err) => reject(err)
        );
    });
};

// Extract lat/lng from maplink
const getFutsalCoordinates = (maplink: string) => {
    const match = maplink.match(/@([\d.-]+),([\d.-]+)/);
    if (!match) return null;
    return { lat: parseFloat(match[1]), lng: parseFloat(match[2]) };
};

// Haversine formula to calculate distance in km
const haversineDistance = (coord1: { lat: number; lng: number }, coord2: { lat: number; lng: number }) => {
    const toRad = (deg: number) => deg * (Math.PI / 180);
    const R = 6371; // Earth radius in km
    const dLat = toRad(coord2.lat - coord1.lat);
    const dLng = toRad(coord2.lng - coord1.lng);
    const a =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(toRad(coord1.lat)) * Math.cos(toRad(coord2.lat)) * Math.sin(dLng / 2) ** 2;
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

// Sort futsals by distance
const sortFutsalsByDistance = (futsals: Futsal[], userLocation: { lat: number; lng: number }) => {
    return futsals
        .map(f => ({
            ...f,
            distance: getFutsalCoordinates(f.maplink)
                ? haversineDistance(userLocation, getFutsalCoordinates(f.maplink)!)
                : 9999,
        }))
        .sort((a, b) => (a.distance || 0) - (b.distance || 0));
};

export interface Futsal {
    futsal_id: number;
    name: string;
    location: string;
    description: string;
    contact_number: string;
    is_active: boolean;
    verification_status: string;
    image_url?: string;
    slug: string;
    maplink: string;
    distance?: number;
}

function FutsalPage() {
    const [futsals, setFutsals] = useState<Futsal[]>([]);
    const [loading, setLoading] = useState<boolean>(true);
    const [nearestToggle, setNearestToggle] = useState(false);
    const [userLocation, setUserLocation] = useState<{ lat: number; lng: number } | null>(null);

    const listFutsals = async () => {
        try {
            setLoading(true);
            const response = await futsalSvc.listForFutsal();
            setFutsals(response.data.result.list);
        } catch (err) {
            console.error("Futsal fetch error:", err);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        listFutsals();
    }, []);

    const onNearestToggle = async (checked: boolean) => {
        setNearestToggle(checked);

        if (!checked) {
            // Reset to original order
            listFutsals();
            return;
        }

        try {
            const loc = await getUserLocation();
            setUserLocation(loc);

            const sorted = sortFutsalsByDistance(futsals, loc);
            setFutsals(sorted);
        } catch (err) {
            console.error("User location error", err);
            alert("Unable to get your location. Please allow location access.");
            setNearestToggle(false);
        }
    };

    return (
        <>
            {loading ? (
                <LoadingComponents size={LoadingSize.XL} />
            ) : (
                <section className="bg-gray-50 py-8 antialiased dark:bg-gray-900 md:py-12">
                    <div className="mx-auto max-w-screen-xl px-4 2xl:px-0">
                        {/* Futsal title with nearest toggle */}
                        <FutsalTitleComponent
                            nearestToggle={nearestToggle}
                            onNearestToggle={onNearestToggle}
                        />

                        <div className="mb-4 grid gap-4 sm:grid-cols-2 md:mb-8 lg:grid-cols-3 xl:grid-cols-4">
                            {futsals.map((futsal) => (
                                <FutsalCardComponent
                                    key={futsal.futsal_id}
                                    name={futsal.name}
                                    link={`/futsal/${futsal.slug}`}
                                    image={futsal.image_url || "default-futsal-image.jpg"}
                                    location={futsal.location}
                                    contact={futsal.contact_number}
                                >
                                    {/* Show distance if toggle is on */}
                                    {nearestToggle && futsal.distance !== undefined && (
                                        <p className="text-sm text-gray-500 mt-1">
                                            {futsal.distance.toFixed(1)} km away
                                        </p>
                                    )}
                                </FutsalCardComponent>
                            ))}
                        </div>
                    </div>
                </section>
            )}
        </>
    );
}

export default FutsalPage;