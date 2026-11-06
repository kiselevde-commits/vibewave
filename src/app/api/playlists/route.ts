import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth-options";

export async function GET(request: Request): Promise<Response> {
  const session = await getServerSession(authOptions);

  if (!session?.accessToken) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const playlistId = searchParams.get("playlistId");

  try {
    if (playlistId) {
      // Fetch tracks of a specific playlist
      const response = await fetch(
        `https://api.spotify.com/v1/playlists/${playlistId}/tracks?limit=100`,
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        }
      );

      if (!response.ok) {
        return NextResponse.json(
          { error: "Failed to fetch playlist tracks" },
          { status: response.status }
        );
      }

      const data = await response.json();
      return NextResponse.json(data.items.map((item: any) => ({
        id: item.track.id,
        uri: item.track.uri,
        name: item.track.name,
        artist: item.track.artists?.map((a: any) => a.name).join(", ") || "Unknown Artist",
        albumArt: item.track.album?.images?.[0]?.url || "",
        durationMs: item.track.duration_ms,
        addedAt: item.added_at,
      })));
    } else {
      // Fetch all user playlists
      const response = await fetch(
        "https://api.spotify.com/v1/me/playlists?limit=50",
        {
          headers: {
            Authorization: `Bearer ${session.accessToken}`,
          },
        }
      );

      if (!response.ok) {
        return NextResponse.json(
          { error: "Failed to fetch playlists" },
          { status: response.status }
        );
      }

      const data = await response.json();
      return NextResponse.json(data.items.map((playlist: any) => ({
        id: playlist.id,
        name: playlist.name,
        description: playlist.description,
        images: playlist.images,
        tracksCount: playlist.tracks.total,
        owner: playlist.owner.display_name,
        public: playlist.public,
        collaborative: playlist.collaborative,
        uri: playlist.uri,
      })));
    }
  } catch (error) {
    console.error("Playlists API error:", error);
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    );
  }
}