import { useCallback, useEffect, useState } from "react";
import { getProfile } from "../api/users";
import { apiMessage } from "../lib/utils";
import { useApiCacheStore } from "../stores/apiCacheStore";
import type { User } from "../types";

export function useProfile() {
  const cachedProfile = useApiCacheStore((state) => state.profile);
  const setCachedProfile = useApiCacheStore((state) => state.setProfile);
  const [profile, setProfileState] = useState<User | null>(cachedProfile);
  const [isLoading, setIsLoading] = useState(!cachedProfile);
  const [error, setError] = useState<string | null>(null);

  const setProfile = useCallback(
    (nextProfile: User | null) => {
      setProfileState(nextProfile);
      setCachedProfile(nextProfile);
    },
    [setCachedProfile]
  );

  const fetchProfile = useCallback(async (force = false) => {
    if (!force && cachedProfile) {
      setProfileState(cachedProfile);
      setIsLoading(false);
      setError(null);
      return;
    }

    setIsLoading(true);
    setError(null);
    try {
      setProfile(await getProfile());
    } catch (requestError) {
      setError(apiMessage(requestError));
    } finally {
      setIsLoading(false);
    }
  }, [cachedProfile, setProfile]);

  useEffect(() => {
    void fetchProfile();
  }, [fetchProfile]);

  return { profile, setProfile, isLoading, error, refetch: () => fetchProfile(true) };
}
