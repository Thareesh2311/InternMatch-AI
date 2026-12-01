
export const buildSavedListPipeline = ({
  userId,
  internshipCollection,
  joinedFilter = {},
  sort = "recent",
  skip = 0,
  limit = 10
}) => {
  const pipeline = [
    {
      $match: {
        user: userId
      }
    }
  ];

  // Sort saved records before joining internships.
  // This preserves the original recent-first order.
  if (sort === "recent") {
    pipeline.push({
      $sort: {
        savedAt: -1,
        _id: -1
      }
    });
  }

  pipeline.push(
    {
      $lookup: {
        from: internshipCollection,
        localField: "internship",
        foreignField: "_id",
        as: "job"
      }
    },
    {
      $unwind: "$job"
    }
  );

  // Apply internship-specific filters after the join.
  if (
    Object.keys(joinedFilter).length > 0
  ) {
    pipeline.push({
      $match: joinedFilter
    });
  }

  // Company names belong to the joined internship.
  if (sort === "company") {
    pipeline.push({
      $sort: {
        "job.company": 1,
        savedAt: -1
      }
    });
  }

  // Pagination must remain after filtering and joining.
  pipeline.push({
    $facet: {
      rows: [
        {
          $skip: skip
        },
        {
          $limit: limit
        },
        {
          $replaceRoot: {
            newRoot: {
              $mergeObjects: [
                "$job",
                {
                  savedAt: "$savedAt"
                }
              ]
            }
          }
        },
        {
          $project: {
            description: 0,
            __v: 0
          }
        }
      ],
      meta: [
        {
          $count: "total"
        }
      ]
    }
  });

  return pipeline;
};
